import { STORAGE_ADDON_PACK, formatBytes, type PlanCode } from '@clinifotos/shared';
import type { Clinic, Plan } from '@prisma/client';
import { prisma } from '../../core/db/prisma.js';
import { badRequest, conflict } from '../../core/errors/app-error.js';

/**
 * Plan changes and extra storage packs.
 * Changes apply immediately; charging will be done by the payment provider integration
 * (Asaas/Stripe) which should call these same rules once a payment is confirmed.
 */

type ClinicWithPlan = Clinic & { plan: Plan };

/** Total storage the clinic may use: plan quota plus purchased packs. */
export function storageLimitBytes(clinic: ClinicWithPlan) {
  return (
    clinic.plan.storageLimitBytes + BigInt(clinic.extraStoragePacks) * BigInt(STORAGE_ADDON_PACK.sizeBytes)
  );
}

export function monthlyTotalCents(clinic: ClinicWithPlan) {
  return clinic.plan.priceCents + clinic.extraStoragePacks * STORAGE_ADDON_PACK.priceCents;
}

async function loadClinic(clinicId: string) {
  return prisma.clinic.findUniqueOrThrow({ where: { id: clinicId }, include: { plan: true } });
}

export const billingService = {
  async changePlan(clinicId: string, code: PlanCode) {
    const [clinic, plan, patientsCount] = await Promise.all([
      loadClinic(clinicId),
      prisma.plan.findUniqueOrThrow({ where: { code } }),
      prisma.patient.count({ where: { clinicId, deletedAt: null } }),
    ]);
    if (clinic.planId === plan.id) throw conflict('Este já é o plano atual');

    // A downgrade can't leave the clinic over its new limits.
    const newLimit = storageLimitBytes({ ...clinic, plan });
    if (clinic.storageUsedBytes > newLimit) {
      throw badRequest(
        `Você usa ${formatBytes(Number(clinic.storageUsedBytes))}; o plano ${plan.name} comporta ${formatBytes(Number(newLimit))}. Contrate armazenamento extra ou libere espaço antes.`,
      );
    }
    if (plan.maxPatients !== null && patientsCount > plan.maxPatients) {
      throw badRequest(
        `O plano ${plan.name} permite até ${plan.maxPatients} pacientes e você tem ${patientsCount}.`,
      );
    }

    await prisma.clinic.update({ where: { id: clinicId }, data: { planId: plan.id } });
    return { from: clinic.plan.code, to: plan.code };
  },

  async setStoragePacks(clinicId: string, packs: number) {
    const clinic = await loadClinic(clinicId);
    if (clinic.extraStoragePacks === packs) return { from: packs, to: packs };

    const newLimit = storageLimitBytes({ ...clinic, extraStoragePacks: packs });
    if (clinic.storageUsedBytes > newLimit) {
      throw badRequest(
        `Você usa ${formatBytes(Number(clinic.storageUsedBytes))}; com ${packs} pacote(s) o limite seria ${formatBytes(Number(newLimit))}.`,
      );
    }
    await prisma.clinic.update({ where: { id: clinicId }, data: { extraStoragePacks: packs } });
    return { from: clinic.extraStoragePacks, to: packs };
  },
};
