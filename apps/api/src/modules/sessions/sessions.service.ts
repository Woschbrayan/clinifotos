import type { SessionDto, createSessionSchema } from '@clinifotos/shared';
import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../../core/db/prisma.js';
import { notFound } from '../../core/errors/app-error.js';
import { storage } from '../../core/storage/storage.js';
import { assertPatient } from '../patients/patients.service.js';
import { toPhotoDto } from '../photos/photo.mapper.js';

type CreateSessionData = z.output<typeof createSessionSchema>;

const sessionInclude = {
  category: { select: { id: true, name: true, color: true } },
  createdBy: { select: { id: true, name: true } },
  photos: { where: { deletedAt: null }, orderBy: { capturedAt: 'asc' } },
} satisfies Prisma.TreatmentSessionInclude;

type SessionWithRelations = Prisma.TreatmentSessionGetPayload<{ include: typeof sessionInclude }>;

async function toSessionDto(session: SessionWithRelations): Promise<SessionDto> {
  return {
    id: session.id,
    patientId: session.patientId,
    title: session.title,
    category: session.category,
    performedAt: session.performedAt.toISOString().slice(0, 10),
    treatedAreas: session.treatedAreas,
    notes: session.notes,
    photos: await Promise.all(session.photos.map(toPhotoDto)),
    createdBy: session.createdBy,
    createdAt: session.createdAt.toISOString(),
  };
}

/** Resolves a typed category name to its id, reusing an existing one (case-insensitive) or creating it. */
async function resolveCategory(clinicId: string, name: string | undefined) {
  if (!name) return null;
  const existing = await prisma.category.findFirst({
    where: { clinicId, name: { equals: name, mode: 'insensitive' } },
  });
  if (existing) return existing.id;
  const created = await prisma.category.create({ data: { clinicId, name } });
  return created.id;
}

export async function assertSession(clinicId: string, sessionId: string) {
  const session = await prisma.treatmentSession.findFirst({
    where: { id: sessionId, clinicId, patient: { deletedAt: null } },
  });
  if (!session) throw notFound('Sessão');
  return session;
}

export const sessionsService = {
  /** Areas this clinic already used, most frequent first, to suggest while typing. */
  async usedAreas(clinicId: string) {
    const rows = await prisma.$queryRaw<{ area: string }[]>`
      SELECT area, count(*) AS uses
      FROM treatment_sessions, unnest(treated_areas) AS area
      WHERE clinic_id = ${clinicId}::uuid
      GROUP BY area
      ORDER BY uses DESC, area
      LIMIT 30`;
    return rows.map((row) => row.area);
  },

  async listByPatient(clinicId: string, patientId: string) {
    await assertPatient(clinicId, patientId);
    const sessions = await prisma.treatmentSession.findMany({
      where: { clinicId, patientId },
      include: sessionInclude,
      orderBy: [{ performedAt: 'desc' }, { createdAt: 'desc' }],
    });
    return Promise.all(sessions.map(toSessionDto));
  },

  async get(clinicId: string, id: string) {
    await assertSession(clinicId, id);
    const session = await prisma.treatmentSession.findUniqueOrThrow({
      where: { id },
      include: sessionInclude,
    });
    return toSessionDto(session);
  },

  async create(clinicId: string, userId: string, patientId: string, input: CreateSessionData) {
    await assertPatient(clinicId, patientId);
    const categoryId = await resolveCategory(clinicId, input.categoryName);
    const session = await prisma.treatmentSession.create({
      data: {
        clinicId,
        patientId,
        createdById: userId,
        title: input.title,
        categoryId,
        performedAt: new Date(input.performedAt),
        treatedAreas: input.treatedAreas,
        notes: input.notes ?? null,
      },
      include: sessionInclude,
    });
    await prisma.patient.update({ where: { id: patientId }, data: { updatedAt: new Date() } });
    return toSessionDto(session);
  },

  async update(clinicId: string, id: string, input: Partial<CreateSessionData>) {
    await assertSession(clinicId, id);
    const session = await prisma.treatmentSession.update({
      where: { id },
      data: {
        ...(input.title !== undefined && { title: input.title }),
        ...('categoryName' in input && { categoryId: await resolveCategory(clinicId, input.categoryName) }),
        ...(input.performedAt !== undefined && { performedAt: new Date(input.performedAt) }),
        ...(input.treatedAreas !== undefined && { treatedAreas: input.treatedAreas }),
        ...('notes' in input && { notes: input.notes ?? null }),
      },
      include: sessionInclude,
    });
    return toSessionDto(session);
  },

  /** Deletes a session together with its photos (files are removed and quota is released). */
  async remove(clinicId: string, id: string) {
    await assertSession(clinicId, id);
    const photos = await prisma.photo.findMany({ where: { sessionId: id, deletedAt: null } });
    const freedBytes = photos.reduce((sum, photo) => sum + photo.sizeBytes, 0);

    await prisma.$transaction([
      prisma.treatmentSession.delete({ where: { id } }),
      prisma.clinic.update({
        where: { id: clinicId },
        data: { storageUsedBytes: { decrement: freedBytes } },
      }),
    ]);
    await Promise.all(
      photos.flatMap((photo) => [storage.delete(photo.storageKey), storage.delete(photo.thumbnailKey)]),
    );
  },
};
