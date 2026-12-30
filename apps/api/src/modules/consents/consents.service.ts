import { CONSENT_TERMS, type ConsentDto, type createConsentSchema } from '@clinifotos/shared';
import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../../core/db/prisma.js';
import { notFound } from '../../core/errors/app-error.js';
import { assertPatient } from '../patients/patients.service.js';

type CreateConsentData = z.output<typeof createConsentSchema>;

const consentInclude = { collectedBy: { select: { id: true, name: true } } } satisfies Prisma.ConsentInclude;
type ConsentWithCollector = Prisma.ConsentGetPayload<{ include: typeof consentInclude }>;

function toConsentDto(consent: ConsentWithCollector): ConsentDto {
  return {
    id: consent.id,
    version: consent.version,
    allowMarketingUse: consent.allowMarketingUse,
    signedByName: consent.signedByName,
    acceptedAt: consent.acceptedAt.toISOString(),
    revokedAt: consent.revokedAt?.toISOString() ?? null,
    collectedBy: consent.collectedBy,
  };
}

export const consentsService = {
  async listByPatient(clinicId: string, patientId: string) {
    await assertPatient(clinicId, patientId);
    const consents = await prisma.consent.findMany({
      where: { clinicId, patientId },
      include: consentInclude,
      orderBy: { acceptedAt: 'desc' },
    });
    return consents.map(toConsentDto);
  },

  /** Records a new consent; any previous active consent is superseded (revoked). */
  async create(
    clinicId: string,
    userId: string,
    patientId: string,
    input: CreateConsentData,
    client: { ip?: string; userAgent?: string },
  ) {
    await assertPatient(clinicId, patientId);
    const consent = await prisma.$transaction(async (tx) => {
      await tx.consent.updateMany({
        where: { clinicId, patientId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return tx.consent.create({
        data: {
          clinicId,
          patientId,
          collectedById: userId,
          version: input.version,
          termsText: CONSENT_TERMS,
          allowMarketingUse: input.allowMarketingUse,
          signedByName: input.signedByName,
          ip: client.ip,
          userAgent: client.userAgent?.slice(0, 255),
        },
        include: consentInclude,
      });
    });
    return toConsentDto(consent);
  },

  async revoke(clinicId: string, id: string) {
    const consent = await prisma.consent.findFirst({ where: { id, clinicId, revokedAt: null } });
    if (!consent) throw notFound('Consentimento');
    const updated = await prisma.consent.update({
      where: { id },
      data: { revokedAt: new Date() },
      include: consentInclude,
    });
    return toConsentDto(updated);
  },
};
