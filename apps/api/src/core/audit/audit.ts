import type { Prisma } from '@prisma/client';
import type { FastifyRequest } from 'fastify';
import { prisma } from '../db/prisma.js';

interface AuditEntry {
  action: string;
  entity?: string;
  entityId?: string;
  metadata?: Prisma.InputJsonValue;
}

/** Fire-and-forget audit trail for LGPD accountability. Never blocks the request. */
export function audit(request: FastifyRequest, entry: AuditEntry) {
  prisma.auditLog
    .create({
      data: {
        ...entry,
        clinicId: request.auth?.clinicId,
        userId: request.auth?.userId,
        ip: request.ip,
      },
    })
    .catch((error: unknown) => request.log.error({ error, entry }, 'audit log failed'));
}
