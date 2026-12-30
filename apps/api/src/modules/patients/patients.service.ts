import {
  normalizeSearchText,
  type CreatePatientData,
  type Paginated,
  type PatientDto,
  type listPatientsQuerySchema,
} from '@clinifotos/shared';
import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../../core/db/prisma.js';
import { notFound, quotaExceeded } from '../../core/errors/app-error.js';
import { storage } from '../../core/storage/storage.js';

type ListQuery = z.output<typeof listPatientsQuerySchema>;

const patientInclude = {
  _count: { select: { sessions: true, photos: { where: { deletedAt: null } } } },
  consents: { where: { revokedAt: null }, select: { id: true }, take: 1 },
  sessions: { select: { performedAt: true }, orderBy: { performedAt: 'desc' }, take: 1 },
  photos: {
    where: { deletedAt: null },
    select: { thumbnailKey: true },
    orderBy: { capturedAt: 'desc' },
    take: 1,
  },
} satisfies Prisma.PatientInclude;

type PatientWithRelations = Prisma.PatientGetPayload<{ include: typeof patientInclude }>;

const toDate = (value?: string | null) => (value ? new Date(value) : null);
const toIsoDate = (value: Date | null) => (value ? value.toISOString().slice(0, 10) : null);

async function toPatientDto(patient: PatientWithRelations): Promise<PatientDto> {
  const cover = patient.photos[0];
  return {
    id: patient.id,
    fullName: patient.fullName,
    cpf: patient.cpf,
    birthDate: toIsoDate(patient.birthDate),
    gender: patient.gender,
    phone: patient.phone,
    email: patient.email,
    notes: patient.notes,
    nextReturnAt: toIsoDate(patient.nextReturnAt),
    hasConsent: patient.consents.length > 0,
    sessionsCount: patient._count.sessions,
    photosCount: patient._count.photos,
    lastSessionAt: toIsoDate(patient.sessions[0]?.performedAt ?? null),
    coverPhotoUrl: cover ? await storage.signedUrl(cover.thumbnailKey) : null,
    createdAt: patient.createdAt.toISOString(),
    updatedAt: patient.updatedAt.toISOString(),
  };
}

function patientData(input: Partial<CreatePatientData>) {
  return {
    ...(input.fullName !== undefined && {
      fullName: input.fullName,
      searchName: normalizeSearchText(input.fullName),
    }),
    ...('cpf' in input && { cpf: input.cpf ?? null }),
    ...('birthDate' in input && { birthDate: toDate(input.birthDate) }),
    ...(input.gender !== undefined && { gender: input.gender }),
    ...('phone' in input && { phone: input.phone ?? null }),
    ...('email' in input && { email: input.email ?? null }),
    ...('notes' in input && { notes: input.notes ?? null }),
    ...('nextReturnAt' in input && { nextReturnAt: toDate(input.nextReturnAt) }),
  };
}

/** Throws 404 unless the patient exists, is active and belongs to the clinic. */
export async function assertPatient(clinicId: string, patientId: string) {
  const patient = await prisma.patient.findFirst({ where: { id: patientId, clinicId, deletedAt: null } });
  if (!patient) throw notFound('Paciente');
  return patient;
}

export const patientsService = {
  async list(clinicId: string, query: ListQuery): Promise<Paginated<PatientDto>> {
    const where: Prisma.PatientWhereInput = { clinicId, deletedAt: null };
    if (query.filter === 'pending-consent') where.consents = { none: { revokedAt: null } };
    if (query.filter === 'upcoming-return') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      where.nextReturnAt = {
        gte: new Date(today.getTime() - 7 * 86_400_000),
        lte: new Date(today.getTime() + 30 * 86_400_000),
      };
    }
    if (query.search) {
      const term = normalizeSearchText(query.search);
      const digits = query.search.replace(/\D/g, '');
      where.OR = [
        { searchName: { contains: term } },
        ...(digits.length >= 3 ? [{ cpf: { contains: digits } }, { phone: { contains: digits } }] : []),
        { sessions: { some: { title: { contains: query.search, mode: 'insensitive' } } } },
      ];
    }

    const orderBy: Prisma.PatientOrderByWithRelationInput[] =
      query.sort === 'name'
        ? [{ searchName: 'asc' }]
        : query.sort === 'nextReturn'
          ? [{ nextReturnAt: { sort: 'asc', nulls: 'last' } }, { searchName: 'asc' }]
          : [{ updatedAt: 'desc' }];

    const [total, patients] = await prisma.$transaction([
      prisma.patient.count({ where }),
      prisma.patient.findMany({
        where,
        include: patientInclude,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);

    return {
      items: await Promise.all(patients.map(toPatientDto)),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  },

  /** Patients whose return is due within the next `days` days (including overdue ones from the last week). */
  async upcomingReturns(clinicId: string, days = 14) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const from = new Date(today.getTime() - 7 * 86_400_000);
    const to = new Date(today.getTime() + days * 86_400_000);
    const patients = await prisma.patient.findMany({
      where: { clinicId, deletedAt: null, nextReturnAt: { gte: from, lte: to } },
      include: patientInclude,
      orderBy: { nextReturnAt: 'asc' },
      take: 20,
    });
    return Promise.all(patients.map(toPatientDto));
  },

  async get(clinicId: string, id: string) {
    const patient = await prisma.patient.findFirst({
      where: { id, clinicId, deletedAt: null },
      include: patientInclude,
    });
    if (!patient) throw notFound('Paciente');
    return toPatientDto(patient);
  },

  async create(clinicId: string, userId: string, input: CreatePatientData) {
    const clinic = await prisma.clinic.findUniqueOrThrow({
      where: { id: clinicId },
      include: { plan: true },
    });
    if (clinic.plan.maxPatients !== null) {
      const count = await prisma.patient.count({ where: { clinicId, deletedAt: null } });
      if (count >= clinic.plan.maxPatients) {
        throw quotaExceeded(
          `Seu plano permite até ${clinic.plan.maxPatients} pacientes. Faça upgrade para continuar.`,
        );
      }
    }

    const patient = await prisma.patient.create({
      data: {
        ...patientData(input),
        fullName: input.fullName,
        searchName: normalizeSearchText(input.fullName),
        clinicId,
        createdById: userId,
      },
      include: patientInclude,
    });
    return toPatientDto(patient);
  },

  async update(clinicId: string, id: string, input: Partial<CreatePatientData>) {
    await assertPatient(clinicId, id);
    const patient = await prisma.patient.update({
      where: { id },
      data: patientData(input),
      include: patientInclude,
    });
    return toPatientDto(patient);
  },

  /**
   * Soft-deletes the patient and frees the storage used by their photos.
   * Files are removed right away (LGPD right to erasure); rows stay for the audit trail.
   */
  async remove(clinicId: string, id: string) {
    await assertPatient(clinicId, id);
    const photos = await prisma.photo.findMany({ where: { patientId: id, deletedAt: null } });
    const freedBytes = photos.reduce((sum, photo) => sum + photo.sizeBytes, 0);

    await prisma.$transaction([
      prisma.patient.update({ where: { id }, data: { deletedAt: new Date(), cpf: null } }),
      prisma.photo.updateMany({ where: { patientId: id, deletedAt: null }, data: { deletedAt: new Date() } }),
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
