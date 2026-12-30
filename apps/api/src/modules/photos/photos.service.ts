import { randomUUID } from 'node:crypto';
import type { PhotoAngle, updatePhotoSchema, uploadPhotoFieldsSchema } from '@clinifotos/shared';
import type { z } from 'zod';
import { prisma } from '../../core/db/prisma.js';
import { AppError, notFound, quotaExceeded } from '../../core/errors/app-error.js';
import { processPhoto } from '../../core/storage/image-processing.js';
import { storage } from '../../core/storage/storage.js';
import { storageLimitBytes } from '../billing/billing.service.js';
import { assertPatient } from '../patients/patients.service.js';
import { assertSession } from '../sessions/sessions.service.js';
import { toPhotoDto } from './photo.mapper.js';

type UploadFields = z.output<typeof uploadPhotoFieldsSchema>;
type UpdatePhotoData = z.output<typeof updatePhotoSchema>;

async function assertPhoto(clinicId: string, id: string) {
  const photo = await prisma.photo.findFirst({ where: { id, clinicId, deletedAt: null } });
  if (!photo) throw notFound('Foto');
  return photo;
}

export const photosService = {
  async upload(clinicId: string, userId: string, sessionId: string, file: Buffer, fields: UploadFields) {
    const session = await assertSession(clinicId, sessionId);

    const consent = await prisma.consent.findFirst({
      where: { clinicId, patientId: session.patientId, revokedAt: null },
    });
    if (!consent) {
      throw new AppError(
        412,
        'CONSENT_REQUIRED',
        'Registre o consentimento LGPD do paciente antes da primeira foto',
      );
    }

    const image = await processPhoto(file);
    const sizeBytes = image.original.length + image.thumbnail.length;

    const clinic = await prisma.clinic.findUniqueOrThrow({
      where: { id: clinicId },
      include: { plan: true },
    });
    if (clinic.storageUsedBytes + BigInt(sizeBytes) > storageLimitBytes(clinic)) {
      throw quotaExceeded(
        'Limite de armazenamento atingido. Contrate armazenamento extra ou mude de plano em Configurações.',
      );
    }

    const id = randomUUID();
    const prefix = `clinics/${clinicId}/patients/${session.patientId}/${id}`;
    const storageKey = `${prefix}.jpg`;
    const thumbnailKey = `${prefix}_thumb.jpg`;

    await Promise.all([
      storage.put(storageKey, image.original, 'image/jpeg'),
      storage.put(thumbnailKey, image.thumbnail, 'image/jpeg'),
    ]);

    try {
      const [photo] = await prisma.$transaction([
        prisma.photo.create({
          data: {
            id,
            clinicId,
            patientId: session.patientId,
            sessionId,
            storageKey,
            thumbnailKey,
            mimeType: 'image/jpeg',
            sizeBytes,
            width: image.width,
            height: image.height,
            angle: fields.angle,
            deviceTilt: fields.deviceTilt ?? null,
            notes: fields.notes ?? null,
            capturedAt: fields.capturedAt ? new Date(fields.capturedAt) : new Date(),
            uploadedById: userId,
          },
        }),
        prisma.clinic.update({
          where: { id: clinicId },
          data: { storageUsedBytes: { increment: sizeBytes } },
        }),
      ]);
      return toPhotoDto(photo);
    } catch (error) {
      await Promise.all([storage.delete(storageKey), storage.delete(thumbnailKey)]);
      throw error;
    }
  },

  async listByPatient(clinicId: string, patientId: string, angle?: PhotoAngle) {
    await assertPatient(clinicId, patientId);
    const photos = await prisma.photo.findMany({
      where: { clinicId, patientId, deletedAt: null, ...(angle && { angle }) },
      orderBy: { capturedAt: 'asc' },
    });
    return Promise.all(photos.map(toPhotoDto));
  },

  /** Latest photo of the given angle: used as the semi-transparent "ghost" overlay when capturing. */
  async ghostPhoto(clinicId: string, patientId: string, angle: PhotoAngle) {
    await assertPatient(clinicId, patientId);
    const photo = await prisma.photo.findFirst({
      where: { clinicId, patientId, angle, deletedAt: null },
      orderBy: { capturedAt: 'desc' },
    });
    return photo ? toPhotoDto(photo) : null;
  },

  async get(clinicId: string, id: string) {
    return toPhotoDto(await assertPhoto(clinicId, id));
  },

  async update(clinicId: string, id: string, input: UpdatePhotoData) {
    await assertPhoto(clinicId, id);
    const photo = await prisma.photo.update({
      where: { id },
      data: {
        ...(input.angle && { angle: input.angle }),
        ...('notes' in input && { notes: input.notes ?? null }),
      },
    });
    return toPhotoDto(photo);
  },

  async remove(clinicId: string, id: string) {
    const photo = await assertPhoto(clinicId, id);
    await prisma.$transaction([
      prisma.photo.update({ where: { id }, data: { deletedAt: new Date() } }),
      prisma.comparison.deleteMany({ where: { OR: [{ beforePhotoId: id }, { afterPhotoId: id }] } }),
      prisma.clinic.update({
        where: { id: clinicId },
        data: { storageUsedBytes: { decrement: photo.sizeBytes } },
      }),
    ]);
    await Promise.all([storage.delete(photo.storageKey), storage.delete(photo.thumbnailKey)]);
  },
};
