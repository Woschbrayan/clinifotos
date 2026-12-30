import type {
  ClinicDto,
  ClinicUsageDto,
  CompleteOnboardingInput,
  PlanDto,
  UpdateClinicInput,
  UpdateProfileInput,
} from '@clinifotos/shared';
import type { Clinic, Plan } from '@prisma/client';
import { prisma } from '../../core/db/prisma.js';
import type { AuthContext } from '../../core/http/auth.plugin.js';
import { processLogo } from '../../core/storage/image-processing.js';
import { storage } from '../../core/storage/storage.js';
import { toAuthUser } from '../auth/auth.service.js';
import { monthlyTotalCents, storageLimitBytes } from '../billing/billing.service.js';

export function toPlanDto(plan: Plan): PlanDto {
  return {
    code: plan.code,
    name: plan.name,
    storageLimitBytes: Number(plan.storageLimitBytes),
    maxPatients: plan.maxPatients,
    features: plan.features,
    priceCents: plan.priceCents,
  };
}

async function toClinicDto(clinic: Clinic): Promise<ClinicDto> {
  return {
    id: clinic.id,
    name: clinic.name,
    document: clinic.document,
    phone: clinic.phone,
    email: clinic.email,
    address: clinic.address,
    instagram: clinic.instagram,
    logoUrl: clinic.logoKey ? await storage.signedUrl(clinic.logoKey) : null,
    createdAt: clinic.createdAt.toISOString(),
  };
}

function clinicData(input: UpdateClinicInput) {
  return {
    name: input.name,
    document: input.document ?? null,
    phone: input.phone ?? null,
    email: input.email ?? null,
    address: input.address ?? null,
    instagram: input.instagram ?? null,
  };
}

export const clinicsService = {
  async get(clinicId: string) {
    return toClinicDto(await prisma.clinic.findUniqueOrThrow({ where: { id: clinicId } }));
  },

  async update(clinicId: string, input: UpdateClinicInput) {
    return toClinicDto(await prisma.clinic.update({ where: { id: clinicId }, data: clinicData(input) }));
  },

  async uploadLogo(clinicId: string, buffer: Buffer) {
    const png = await processLogo(buffer);
    const key = `clinics/${clinicId}/logo-${Date.now()}.png`;
    await storage.put(key, png, 'image/png');

    const previous = await prisma.clinic.findUniqueOrThrow({
      where: { id: clinicId },
      select: { logoKey: true },
    });
    const clinic = await prisma.clinic.update({ where: { id: clinicId }, data: { logoKey: key } });
    if (previous.logoKey) await storage.delete(previous.logoKey);
    return toClinicDto(clinic);
  },

  async removeLogo(clinicId: string) {
    const previous = await prisma.clinic.findUniqueOrThrow({
      where: { id: clinicId },
      select: { logoKey: true },
    });
    const clinic = await prisma.clinic.update({ where: { id: clinicId }, data: { logoKey: null } });
    if (previous.logoKey) await storage.delete(previous.logoKey);
    return toClinicDto(clinic);
  },

  async usage(clinicId: string): Promise<ClinicUsageDto> {
    const [clinic, patientsCount, photosCount, sessionsCount] = await Promise.all([
      prisma.clinic.findUniqueOrThrow({ where: { id: clinicId }, include: { plan: true } }),
      prisma.patient.count({ where: { clinicId, deletedAt: null } }),
      prisma.photo.count({ where: { clinicId, deletedAt: null } }),
      prisma.treatmentSession.count({ where: { clinicId } }),
    ]);
    return {
      plan: toPlanDto(clinic.plan),
      storageUsedBytes: Number(clinic.storageUsedBytes),
      storageLimitBytes: Number(storageLimitBytes(clinic)),
      extraStoragePacks: clinic.extraStoragePacks,
      monthlyTotalCents: monthlyTotalCents(clinic),
      patientsCount,
      photosCount,
      sessionsCount,
    };
  },

  async listPlans() {
    const plans = await prisma.plan.findMany({ orderBy: { priceCents: 'asc' } });
    return plans.map(toPlanDto);
  },

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const user = await prisma.user.update({
      where: { id: userId },
      data: { name: input.name, professionalRegistry: input.professionalRegistry ?? null },
    });
    return toAuthUser(user);
  },

  /** Members without management rights only complete their own profile; the clinic data is ignored. */
  async completeOnboarding(auth: AuthContext, input: CompleteOnboardingInput) {
    const canManageClinic = auth.role === 'OWNER' || auth.role === 'ADMIN';
    const user = await prisma.$transaction(async (tx) => {
      if (canManageClinic) {
        await tx.clinic.update({ where: { id: auth.clinicId }, data: clinicData(input.clinic) });
      }
      return tx.user.update({
        where: { id: auth.userId },
        data: {
          name: input.profile.name,
          professionalRegistry: input.profile.professionalRegistry ?? null,
          onboardingCompletedAt: new Date(),
        },
      });
    });
    return toAuthUser(user);
  },
};
