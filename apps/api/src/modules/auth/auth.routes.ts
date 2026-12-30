import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  type AuthResponse,
} from '@clinifotos/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { audit } from '../../core/audit/audit.js';
import { env, isProduction } from '../../core/config/env.js';
import { unauthorized } from '../../core/errors/app-error.js';
import { parse } from '../../core/http/validate.js';
import { authService, type AuthSession } from './auth.service.js';
import { REFRESH_COOKIE } from './tokens.js';

const authRateLimit = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };

/** Scope the refresh cookie to the auth routes as the browser sees them (e.g. `/api/auth` behind a proxy). */
const REFRESH_COOKIE_PATH = `${new URL(env.PUBLIC_API_URL, 'http://localhost').pathname.replace(/\/$/, '')}/auth`;

function clientInfo(request: FastifyRequest) {
  return { ip: request.ip, userAgent: request.headers['user-agent'] };
}

async function sendSession(reply: FastifyReply, session: AuthSession, status = 200) {
  const accessToken = await reply.jwtSign({
    sub: session.user.id,
    cid: session.clinic.id,
    role: session.clinic.role,
  });

  reply.setCookie(REFRESH_COOKIE, session.refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: REFRESH_COOKIE_PATH,
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60,
  });

  const body: AuthResponse = {
    accessToken,
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
    user: session.user,
    clinic: session.clinic,
  };
  return reply.status(status).send(body);
}

export async function authRoutes(app: FastifyInstance) {
  app.post('/register', authRateLimit, async (request, reply) => {
    const input = parse(registerSchema, request.body);
    const session = await authService.register(input, clientInfo(request));
    return sendSession(reply, session, 201);
  });

  app.post('/login', authRateLimit, async (request, reply) => {
    const input = parse(loginSchema, request.body);
    const session = await authService.login(input, clientInfo(request));
    return sendSession(reply, session);
  });

  app.post('/refresh', async (request, reply) => {
    const token = request.cookies[REFRESH_COOKIE];
    if (!token) throw unauthorized();
    const session = await authService.refresh(token, clientInfo(request));
    return sendSession(reply, session);
  });

  app.post('/logout', async (request, reply) => {
    await authService.logout(request.cookies[REFRESH_COOKIE]);
    reply.clearCookie(REFRESH_COOKIE, { path: REFRESH_COOKIE_PATH });
    return reply.status(204).send();
  });

  app.post('/forgot-password', authRateLimit, async (request, reply) => {
    const { email } = parse(forgotPasswordSchema, request.body);
    await authService.forgotPassword(email);
    return reply.status(204).send();
  });

  app.post('/reset-password', authRateLimit, async (request, reply) => {
    const input = parse(resetPasswordSchema, request.body);
    await authService.resetPassword(input);
    return reply.status(204).send();
  });

  app.get('/me', { onRequest: app.authenticate }, async (request) => {
    return authService.me(request.auth.userId, request.auth.clinicId);
  });

  app.post('/change-password', { onRequest: app.authenticate }, async (request, reply) => {
    const input = parse(changePasswordSchema, request.body);
    await authService.changePassword(request.auth.userId, input);
    audit(request, { action: 'user.change_password', entity: 'user', entityId: request.auth.userId });
    return reply.status(204).send();
  });
}
