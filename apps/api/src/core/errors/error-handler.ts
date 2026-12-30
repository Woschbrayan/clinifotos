import { Prisma } from '@prisma/client';
import type { ApiErrorBody } from '@clinifotos/shared';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AppError } from './app-error.js';

function send(reply: FastifyReply, status: number, error: ApiErrorBody['error']) {
  return reply.status(status).send({ error } satisfies ApiErrorBody);
}

export function errorHandler(error: FastifyError | Error, request: FastifyRequest, reply: FastifyReply) {
  if (error instanceof AppError) {
    return send(reply, error.statusCode, {
      code: error.code,
      message: error.message,
      details: error.details,
    });
  }

  if (error instanceof ZodError) {
    return send(reply, 400, {
      code: 'VALIDATION_ERROR',
      message: 'Dados inválidos',
      details: error.flatten().fieldErrors,
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return send(reply, 409, { code: 'CONFLICT', message: 'Registro já existe', details: error.meta });
    }
    if (error.code === 'P2025') {
      return send(reply, 404, { code: 'NOT_FOUND', message: 'Registro não encontrado' });
    }
  }

  const statusCode = 'statusCode' in error && error.statusCode ? error.statusCode : 500;
  if (statusCode < 500) {
    return send(reply, statusCode, { code: (error as FastifyError).code ?? 'ERROR', message: error.message });
  }

  request.log.error(error);
  return send(reply, 500, { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor' });
}
