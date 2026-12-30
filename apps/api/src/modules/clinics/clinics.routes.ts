import { completeOnboardingSchema, updateClinicSchema, updateProfileSchema } from '@clinifotos/shared';
import type { FastifyInstance } from 'fastify';
import { audit } from '../../core/audit/audit.js';
import { readSingleFile } from '../../core/http/multipart.js';
import { parse } from '../../core/http/validate.js';
import { clinicsService } from './clinics.service.js';

const LOGO_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

export async function clinicsRoutes(app: FastifyInstance) {
  app.addHook('onRequest', app.authenticate);
  const managers = { preHandler: app.requireRole('OWNER', 'ADMIN') };

  app.get('/clinic', async (request) => clinicsService.get(request.auth.clinicId));

  app.put('/clinic', managers, async (request) => {
    const input = parse(updateClinicSchema, request.body);
    const clinic = await clinicsService.update(request.auth.clinicId, input);
    audit(request, { action: 'clinic.update', entity: 'clinic', entityId: clinic.id });
    return clinic;
  });

  app.post('/clinic/logo', managers, async (request) => {
    const file = await readSingleFile(request, {
      acceptedMimeTypes: LOGO_MIME_TYPES,
      maxBytes: 5 * 1024 * 1024,
    });
    return clinicsService.uploadLogo(request.auth.clinicId, file.buffer);
  });

  app.delete('/clinic/logo', managers, async (request) => clinicsService.removeLogo(request.auth.clinicId));

  app.get('/clinic/usage', async (request) => clinicsService.usage(request.auth.clinicId));

  app.get('/plans', async () => clinicsService.listPlans());

  app.put('/profile', async (request) => {
    const input = parse(updateProfileSchema, request.body);
    return clinicsService.updateProfile(request.auth.userId, input);
  });

  app.post('/onboarding/complete', async (request) => {
    const input = parse(completeOnboardingSchema, request.body);
    return clinicsService.completeOnboarding(request.auth, input);
  });
}
