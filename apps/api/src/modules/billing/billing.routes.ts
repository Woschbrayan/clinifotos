import { changePlanSchema, updateStorageAddonsSchema } from '@clinifotos/shared';
import type { FastifyInstance } from 'fastify';
import { audit } from '../../core/audit/audit.js';
import { parse } from '../../core/http/validate.js';
import { clinicsService } from '../clinics/clinics.service.js';
import { billingService } from './billing.service.js';

export async function billingRoutes(app: FastifyInstance) {
  app.addHook('onRequest', app.authenticate);
  // Only the people responsible for the clinic can change what it pays for.
  app.addHook('preHandler', app.requireRole('OWNER', 'ADMIN'));

  app.post('/plan', async (request) => {
    const { plan } = parse(changePlanSchema, request.body);
    const change = await billingService.changePlan(request.auth.clinicId, plan);
    audit(request, {
      action: 'billing.change_plan',
      entity: 'clinic',
      entityId: request.auth.clinicId,
      metadata: change,
    });
    return clinicsService.usage(request.auth.clinicId);
  });

  app.put('/storage-addons', async (request) => {
    const { packs } = parse(updateStorageAddonsSchema, request.body);
    const change = await billingService.setStoragePacks(request.auth.clinicId, packs);
    audit(request, {
      action: 'billing.storage_packs',
      entity: 'clinic',
      entityId: request.auth.clinicId,
      metadata: change,
    });
    return clinicsService.usage(request.auth.clinicId);
  });
}
