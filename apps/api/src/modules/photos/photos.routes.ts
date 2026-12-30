import {
  ACCEPTED_PHOTO_MIME_TYPES,
  MAX_PHOTO_SIZE_BYTES,
  PhotoAngle,
  createComparisonSchema,
  ghostPhotoQuerySchema,
  idParamsSchema,
  updatePhotoSchema,
  uploadPhotoFieldsSchema,
} from '@clinifotos/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { audit } from '../../core/audit/audit.js';
import { readSingleFile } from '../../core/http/multipart.js';
import { parse } from '../../core/http/validate.js';
import { comparisonsService } from './comparisons.service.js';
import { photosService } from './photos.service.js';

const listQuerySchema = z.object({ angle: z.nativeEnum(PhotoAngle).optional() });

export async function photosRoutes(app: FastifyInstance) {
  app.addHook('onRequest', app.authenticate);

  app.post('/sessions/:id/photos', async (request, reply) => {
    const { id } = parse(idParamsSchema, request.params);
    const file = await readSingleFile(request, {
      acceptedMimeTypes: ACCEPTED_PHOTO_MIME_TYPES,
      maxBytes: MAX_PHOTO_SIZE_BYTES,
    });
    const fields = parse(uploadPhotoFieldsSchema, file.fields);
    const photo = await photosService.upload(
      request.auth.clinicId,
      request.auth.userId,
      id,
      file.buffer,
      fields,
    );
    audit(request, { action: 'photo.upload', entity: 'photo', entityId: photo.id });
    return reply.status(201).send(photo);
  });

  app.get('/patients/:id/photos', async (request) => {
    const { id } = parse(idParamsSchema, request.params);
    const { angle } = parse(listQuerySchema, request.query);
    return photosService.listByPatient(request.auth.clinicId, id, angle);
  });

  app.get('/patients/:id/ghost-photo', async (request) => {
    const { id } = parse(idParamsSchema, request.params);
    const { angle } = parse(ghostPhotoQuerySchema, request.query);
    return { photo: await photosService.ghostPhoto(request.auth.clinicId, id, angle) };
  });

  app.get('/photos/:id', async (request) => {
    const { id } = parse(idParamsSchema, request.params);
    audit(request, { action: 'photo.view', entity: 'photo', entityId: id });
    return photosService.get(request.auth.clinicId, id);
  });

  app.patch('/photos/:id', async (request) => {
    const { id } = parse(idParamsSchema, request.params);
    const input = parse(updatePhotoSchema, request.body);
    return photosService.update(request.auth.clinicId, id, input);
  });

  app.delete('/photos/:id', async (request, reply) => {
    const { id } = parse(idParamsSchema, request.params);
    await photosService.remove(request.auth.clinicId, id);
    audit(request, { action: 'photo.delete', entity: 'photo', entityId: id });
    return reply.status(204).send();
  });

  app.get('/patients/:id/comparisons', async (request) => {
    const { id } = parse(idParamsSchema, request.params);
    return comparisonsService.listByPatient(request.auth.clinicId, id);
  });

  app.post('/patients/:id/comparisons', async (request, reply) => {
    const { id } = parse(idParamsSchema, request.params);
    const input = parse(createComparisonSchema, request.body);
    const comparison = await comparisonsService.create(request.auth.clinicId, request.auth.userId, id, input);
    return reply.status(201).send(comparison);
  });

  app.delete('/comparisons/:id', async (request, reply) => {
    const { id } = parse(idParamsSchema, request.params);
    await comparisonsService.remove(request.auth.clinicId, id);
    return reply.status(204).send();
  });
}
