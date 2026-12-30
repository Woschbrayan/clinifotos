import type { FastifyInstance } from 'fastify';
import { dashboardService } from './dashboard.service.js';

export async function dashboardRoutes(app: FastifyInstance) {
  app.addHook('onRequest', app.authenticate);

  app.get('/', async (request) => dashboardService.get(request.auth.clinicId));
}
