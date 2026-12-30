import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import Fastify from 'fastify';
import { env, isProduction } from './core/config/env.js';
import { prisma } from './core/db/prisma.js';
import { errorHandler } from './core/errors/error-handler.js';
import { authPlugin } from './core/http/auth.plugin.js';
import { filesRoutes } from './core/storage/files.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { billingRoutes } from './modules/billing/billing.routes.js';
import { categoriesRoutes } from './modules/categories/categories.routes.js';
import { clinicsRoutes } from './modules/clinics/clinics.routes.js';
import { consentsRoutes } from './modules/consents/consents.routes.js';
import { dashboardRoutes } from './modules/dashboard/dashboard.routes.js';
import { patientsRoutes } from './modules/patients/patients.routes.js';
import { photosRoutes } from './modules/photos/photos.routes.js';
import { sessionsRoutes } from './modules/sessions/sessions.routes.js';

export async function buildApp() {
  const app = Fastify({
    trustProxy: true,
    logger: isProduction
      ? { level: 'info', redact: ['req.headers.authorization', 'req.headers.cookie'] }
      : {
          level: 'info',
          transport: {
            target: 'pino-pretty',
            options: { translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
          },
        },
  });

  app.setErrorHandler(errorHandler);

  await app.register(helmet, { crossOriginResourcePolicy: { policy: 'cross-origin' } });
  await app.register(cors, { origin: env.WEB_ORIGIN, credentials: true });
  await app.register(cookie);
  await app.register(rateLimit, { max: 300, timeWindow: '1 minute' });
  await app.register(multipart);
  await app.register(authPlugin);

  app.get('/health', async () => {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  });

  await app.register(filesRoutes);
  await app.register(authRoutes, { prefix: '/auth' });
  await app.register(clinicsRoutes);
  await app.register(patientsRoutes, { prefix: '/patients' });
  await app.register(sessionsRoutes);
  await app.register(photosRoutes);
  await app.register(consentsRoutes);
  await app.register(categoriesRoutes, { prefix: '/categories' });
  await app.register(dashboardRoutes, { prefix: '/dashboard' });
  await app.register(billingRoutes, { prefix: '/clinic' });

  app.addHook('onClose', () => prisma.$disconnect());

  return app;
}
