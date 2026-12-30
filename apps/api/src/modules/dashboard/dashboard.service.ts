import type { DashboardCounts, DashboardDto } from '@clinifotos/shared';
import { prisma } from '../../core/db/prisma.js';
import { storageLimitBytes } from '../billing/billing.service.js';
import { comparisonInclude, toComparisonDto } from '../photos/comparisons.service.js';

const DAY_MS = 86_400_000;

async function counts(clinicId: string, since?: Date): Promise<DashboardCounts> {
  const created = since ? { createdAt: { gte: since } } : {};
  const [patients, sessions, photos, comparisons] = await Promise.all([
    prisma.patient.count({ where: { clinicId, deletedAt: null, ...created } }),
    prisma.treatmentSession.count({ where: { clinicId, ...created } }),
    prisma.photo.count({ where: { clinicId, deletedAt: null, ...created } }),
    prisma.comparison.count({ where: { clinicId, ...created } }),
  ]);
  return { patients, sessions, photos, comparisons };
}

export const dashboardService = {
  async get(clinicId: string): Promise<DashboardDto> {
    const [totals, last30Days, clinic, comparisons] = await Promise.all([
      counts(clinicId),
      counts(clinicId, new Date(Date.now() - 30 * DAY_MS)),
      prisma.clinic.findUniqueOrThrow({ where: { id: clinicId }, include: { plan: true } }),
      prisma.comparison.findMany({
        where: { clinicId, patient: { deletedAt: null } },
        include: { ...comparisonInclude, patient: { select: { fullName: true } } },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
    ]);

    return {
      totals,
      last30Days,
      storage: {
        usedBytes: Number(clinic.storageUsedBytes),
        limitBytes: Number(storageLimitBytes(clinic)),
        planName: clinic.plan.name,
      },
      recentComparisons: await Promise.all(
        comparisons.map(async (comparison) => ({
          ...(await toComparisonDto(comparison)),
          patientName: comparison.patient.fullName,
        })),
      ),
    };
  },
};
