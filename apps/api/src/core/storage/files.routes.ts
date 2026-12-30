import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { forbidden, notFound } from '../errors/app-error.js';
import { parse } from '../http/validate.js';
import { storage, verifyLocalSignature } from './storage.js';

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

const querySchema = z.object({ exp: z.coerce.number(), sig: z.string() });

/** Serves files for the local storage driver, gated by an HMAC-signed, expiring URL. */
export async function filesRoutes(app: FastifyInstance) {
  app.get('/files/*', async (request, reply) => {
    const key = (request.params as { '*': string })['*'];
    const { exp, sig } = parse(querySchema, request.query);
    if (!verifyLocalSignature(key, exp, sig)) throw forbidden('Link expirado ou inválido');

    const body = await storage.get(key).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') throw notFound('Arquivo');
      throw error;
    });
    return reply
      .header('Content-Type', MIME_BY_EXT[path.extname(key).toLowerCase()] ?? 'application/octet-stream')
      .header('Cache-Control', 'private, max-age=3600')
      .header('Cross-Origin-Resource-Policy', 'cross-origin')
      .send(body);
  });
}
