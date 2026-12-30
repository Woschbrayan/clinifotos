import type { ComparisonDto, createComparisonSchema } from '@clinifotos/shared';
import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../../core/db/prisma.js';
import { badRequest, notFound } from '../../core/errors/app-error.js';
import { assertPatient } from '../patients/patients.service.js';
import { toPhotoDto } from './photo.mapper.js';

type CreateComparisonData = z.output<typeof createComparisonSchema>;

export const comparisonInclude = { beforePhoto: true, afterPhoto: true } satisfies Prisma.ComparisonInclude;
type ComparisonWithPhotos = Prisma.ComparisonGetPayload<{ include: typeof comparisonInclude }>;

export async function toComparisonDto(comparison: ComparisonWithPhotos): Promise<ComparisonDto> {
  const [before, after] = await Promise.all([
    toPhotoDto(comparison.beforePhoto),
    toPhotoDto(comparison.afterPhoto),
  ]);
  return {
    id: comparison.id,
    patientId: comparison.patientId,
    title: comparison.title,
    layout: comparison.layout,
    borderWidth: comparison.borderWidth,
    borderColor: comparison.borderColor,
    before,
    after,
    createdAt: comparison.createdAt.toISOString(),
  };
}

export const comparisonsService = {
  async listByPatient(clinicId: string, patientId: string) {
    await assertPatient(clinicId, patientId);
    const comparisons = await prisma.comparison.findMany({
      where: { clinicId, patientId },
      include: comparisonInclude,
      orderBy: { createdAt: 'desc' },
    });
    return Promise.all(comparisons.map(toComparisonDto));
  },

  async create(clinicId: string, userId: string, patientId: string, input: CreateComparisonData) {
    await assertPatient(clinicId, patientId);
    if (input.beforePhotoId === input.afterPhotoId) throw badRequest('Escolha duas fotos diferentes');

    const photos = await prisma.photo.findMany({
      where: { id: { in: [input.beforePhotoId, input.afterPhotoId] }, clinicId, patientId, deletedAt: null },
      select: { id: true },
    });
    if (photos.length !== 2) throw badRequest('As fotos precisam pertencer ao paciente');

    const comparison = await prisma.comparison.create({
      data: { ...input, title: input.title ?? null, clinicId, patientId, createdById: userId },
      include: comparisonInclude,
    });
    return toComparisonDto(comparison);
  },

  async remove(clinicId: string, id: string) {
    const { count } = await prisma.comparison.deleteMany({ where: { id, clinicId } });
    if (count === 0) throw notFound('Comparação');
  },
};
