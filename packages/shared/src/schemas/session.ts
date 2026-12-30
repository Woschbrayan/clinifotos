import { z } from 'zod';
import { hexColorSchema, isoDateSchema, optionalText } from './common.js';
import type { PhotoDto } from './photo.js';

/** Trims, drops empties and removes case-insensitive duplicates, keeping the first spelling. */
const treatedAreasSchema = z
  .array(z.string().trim().max(40))
  .max(20, 'Máximo de 20 áreas')
  .default([])
  .transform((areas) => {
    const seen = new Set<string>();
    return areas.filter((area) => {
      const key = area.toLocaleLowerCase('pt-BR');
      if (!area || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });

export const createSessionSchema = z.object({
  title: z.string().trim().min(2, 'Informe o procedimento').max(160),
  /** Typed freely; an existing category with the same name is reused, otherwise one is created. */
  categoryName: optionalText(60),
  performedAt: isoDateSchema,
  treatedAreas: treatedAreasSchema,
  notes: optionalText(4000),
});
export type CreateSessionInput = z.input<typeof createSessionSchema>;

export const updateSessionSchema = createSessionSchema.partial();
export type UpdateSessionInput = z.input<typeof updateSessionSchema>;

export interface CategoryDto {
  id: string;
  name: string;
  color: string;
}

export const upsertCategorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  color: hexColorSchema.default('#905bf4'),
});
export type UpsertCategoryInput = z.input<typeof upsertCategorySchema>;

export interface SessionDto {
  id: string;
  patientId: string;
  title: string;
  category: CategoryDto | null;
  performedAt: string;
  treatedAreas: string[];
  notes: string | null;
  photos: PhotoDto[];
  createdBy: { id: string; name: string };
  createdAt: string;
}
