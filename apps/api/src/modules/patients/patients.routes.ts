import {
  createPatientSchema,
  idParamsSchema,
  listPatientsQuerySchema,
  updatePatientSchema,
} from '@clinifotos/shared';
import type { FastifyInstance } from 'fastify';
import { audit } from '../../core/audit/audit.js';
import { parse } from '../../core/http/validate.js';
import { patientsService } from './patients.service.js';

export async function patientsRoutes(app: FastifyInstance) {
  app.addHook('onRequest', app.authenticate);

  app.get('/', async (request) => {
    const query = parse(listPatientsQuerySchema, request.query);
    return patientsService.list(request.auth.clinicId, query);
  });

  app.get('/upcoming-returns', async (request) => patientsService.upcomingReturns(request.auth.clinicId));

  app.get('/:id', async (request) => {
    const { id } = parse(idParamsSchema, request.params);
    audit(request, { action: 'patient.view', entity: 'patient', entityId: id });
    return patientsService.get(request.auth.clinicId, id);
  });

  app.post('/', async (request, reply) => {
    const input = parse(createPatientSchema, request.body);
    const patient = await patientsService.create(request.auth.clinicId, request.auth.userId, input);
    audit(request, { action: 'patient.create', entity: 'patient', entityId: patient.id });
    return reply.status(201).send(patient);
  });

  app.patch('/:id', async (request) => {
    const { id } = parse(idParamsSchema, request.params);
    const input = parse(updatePatientSchema, request.body);
    const patient = await patientsService.update(request.auth.clinicId, id, input);
    audit(request, { action: 'patient.update', entity: 'patient', entityId: id });
    return patient;
  });

  app.delete(
    '/:id',
    { preHandler: app.requireRole('OWNER', 'ADMIN', 'PROFESSIONAL') },
    async (request, reply) => {
      const { id } = parse(idParamsSchema, request.params);
      await patientsService.remove(request.auth.clinicId, id);
      audit(request, { action: 'patient.delete', entity: 'patient', entityId: id });
      return reply.status(204).send();
    },
  );
}
