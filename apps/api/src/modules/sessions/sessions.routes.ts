import { createSessionSchema, idParamsSchema, updateSessionSchema } from '@clinifotos/shared';
import type { FastifyInstance } from 'fastify';
import { audit } from '../../core/audit/audit.js';
import { parse } from '../../core/http/validate.js';
import { sessionsService } from './sessions.service.js';

export async function sessionsRoutes(app: FastifyInstance) {
  app.addHook('onRequest', app.authenticate);

  app.get('/patients/:id/sessions', async (request) => {
    const { id } = parse(idParamsSchema, request.params);
    return sessionsService.listByPatient(request.auth.clinicId, id);
  });

  app.post('/patients/:id/sessions', async (request, reply) => {
    const { id } = parse(idParamsSchema, request.params);
    const input = parse(createSessionSchema, request.body);
    const session = await sessionsService.create(request.auth.clinicId, request.auth.userId, id, input);
    audit(request, { action: 'session.create', entity: 'session', entityId: session.id });
    return reply.status(201).send(session);
  });

  app.get('/sessions/treated-areas', async (request) => sessionsService.usedAreas(request.auth.clinicId));

  app.get('/sessions/:id', async (request) => {
    const { id } = parse(idParamsSchema, request.params);
    return sessionsService.get(request.auth.clinicId, id);
  });

  app.patch('/sessions/:id', async (request) => {
    const { id } = parse(idParamsSchema, request.params);
    const input = parse(updateSessionSchema, request.body);
    return sessionsService.update(request.auth.clinicId, id, input);
  });

  app.delete('/sessions/:id', async (request, reply) => {
    const { id } = parse(idParamsSchema, request.params);
    await sessionsService.remove(request.auth.clinicId, id);
    audit(request, { action: 'session.delete', entity: 'session', entityId: id });
    return reply.status(204).send();
  });
}
