import fastifyJwt from '@fastify/jwt';
import type { MemberRole } from '@clinifotos/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { env } from '../config/env.js';
import { forbidden, unauthorized } from '../errors/app-error.js';

export interface AccessTokenPayload {
  sub: string;
  cid: string;
  role: MemberRole;
}

export interface AuthContext {
  userId: string;
  clinicId: string;
  role: MemberRole;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AccessTokenPayload;
    user: AccessTokenPayload;
  }
}

declare module 'fastify' {
  interface FastifyRequest {
    auth: AuthContext;
  }
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireRole: (...roles: MemberRole[]) => (request: FastifyRequest) => Promise<void>;
  }
}

export const authPlugin = fp(async (app) => {
  await app.register(fastifyJwt, {
    secret: env.JWT_SECRET,
    sign: { expiresIn: env.ACCESS_TOKEN_TTL_SECONDS },
  });

  app.decorateRequest('auth', null as unknown as AuthContext);

  app.decorate('authenticate', async (request: FastifyRequest) => {
    try {
      const payload = await request.jwtVerify<AccessTokenPayload>();
      request.auth = { userId: payload.sub, clinicId: payload.cid, role: payload.role };
    } catch {
      throw unauthorized('Sessão expirada ou inválida');
    }
  });

  app.decorate('requireRole', (...roles: MemberRole[]) => async (request: FastifyRequest) => {
    if (!roles.includes(request.auth.role)) throw forbidden();
  });
});
