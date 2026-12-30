import type { PhotoDto } from '@clinifotos/shared';
import type { Photo } from '@prisma/client';
import { storage } from '../../core/storage/storage.js';

export async function toPhotoDto(photo: Photo): Promise<PhotoDto> {
  const [url, thumbnailUrl] = await Promise.all([
    storage.signedUrl(photo.storageKey),
    storage.signedUrl(photo.thumbnailKey),
  ]);
  return {
    id: photo.id,
    sessionId: photo.sessionId,
    patientId: photo.patientId,
    angle: photo.angle,
    notes: photo.notes,
    width: photo.width,
    height: photo.height,
    sizeBytes: photo.sizeBytes,
    capturedAt: photo.capturedAt.toISOString(),
    url,
    thumbnailUrl,
    createdAt: photo.createdAt.toISOString(),
  };
}
