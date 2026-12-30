import {
  CONSENT_TERMS,
  CURRENT_CONSENT_VERSION,
  createConsentSchema,
  idParamsSchema,
} from '@clinifotos/shared';
import type { FastifyInstance } from 'fastify';
import { audit } from '../../core/audit/audit.js';
import { parse } from '../../core/http/validate.js';
import { consentsService } from './consents.service.js';

export async function consentsRoutes(app: FastifyInstance) {
  app.addHook('onRequest', app.authenticate);

  app.get('/consent-terms', async () => ({ version: CURRENT_CONSENT_VERSION, text: CONSENT_TERMS }));

  app.get('/patients/:id/consents', async (request) => {
    const { id } = parse(idParamsSchema, request.params);
    return consentsService.listByPatient(request.auth.clinicId, id);
  });

  app.post('/patients/:id/consents', async (request, reply) => {
    const { id } = parse(idParamsSchema, request.params);
    const input = parse(createConsentSchema, request.body);
    const consent = await consentsService.create(request.auth.clinicId, request.auth.userId, id, input, {
      ip: request.ip,
      userAgent: request.headers['user-agent'],
    });
    audit(request, { action: 'consent.create', entity: 'patient', entityId: id });
    return reply.status(201).send(consent);
  });

  app.post('/consents/:id/revoke', async (request) => {
    const { id } = parse(idParamsSchema, request.params);
    const consent = await consentsService.revoke(request.auth.clinicId, id);
    audit(request, { action: 'consent.revoke', entity: 'consent', entityId: id });
    return consent;
  });
}
