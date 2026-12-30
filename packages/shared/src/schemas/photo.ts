import { z } from 'zod';
import { ComparisonLayout, PhotoAngle } from '../enums.js';
import { hexColorSchema, idSchema, isoDateSchema, optionalText } from './common.js';

export const ACCEPTED_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_PHOTO_SIZE_BYTES = 25 * 1024 * 1024;

/** Metadata sent as multipart fields next to the file. */
export const uploadPhotoFieldsSchema = z.object({
  angle: z.nativeEnum(PhotoAngle).default(PhotoAngle.FRONTAL),
  notes: optionalText(2000),
  capturedAt: isoDateSchema.optional(),
  /** Device tilt in degrees at capture time (mobile gyroscope). */
  deviceTilt: z.coerce.number().min(-180).max(180).optional(),
});
export type UploadPhotoFields = z.input<typeof uploadPhotoFieldsSchema>;

export const updatePhotoSchema = z.object({
  angle: z.nativeEnum(PhotoAngle).optional(),
  notes: optionalText(2000),
});
export type UpdatePhotoInput = z.input<typeof updatePhotoSchema>;

export const ghostPhotoQuerySchema = z.object({
  angle: z.nativeEnum(PhotoAngle).default(PhotoAngle.FRONTAL),
});

export interface PhotoDto {
  id: string;
  sessionId: string;
  patientId: string;
  angle: PhotoAngle;
  notes: string | null;
  width: number;
  height: number;
  sizeBytes: number;
  capturedAt: string;
  url: string;
  thumbnailUrl: string;
  createdAt: string;
}

export const createComparisonSchema = z.object({
  beforePhotoId: idSchema,
  afterPhotoId: idSchema,
  layout: z.nativeEnum(ComparisonLayout).default(ComparisonLayout.SIDE_BY_SIDE),
  borderWidth: z.number().int().min(0).max(64).default(8),
  borderColor: hexColorSchema.default('#ffffff'),
  title: optionalText(120),
});
export type CreateComparisonInput = z.input<typeof createComparisonSchema>;

export interface ComparisonDto {
  id: string;
  patientId: string;
  title: string | null;
  layout: ComparisonLayout;
  borderWidth: number;
  borderColor: string;
  before: PhotoDto;
  after: PhotoDto;
  createdAt: string;
}
