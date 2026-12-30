import { z } from 'zod';
import { Gender } from '../enums.js';
import { isoDateSchema, optionalText, paginationQuerySchema } from './common.js';

const cpfSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .refine((value) => value.length === 11, 'CPF deve ter 11 dígitos');

export const createPatientSchema = z.object({
  fullName: z.string().trim().min(2, 'Informe o nome').max(160),
  cpf: cpfSchema.optional().or(z.literal('').transform(() => undefined)),
  birthDate: isoDateSchema.optional().or(z.literal('').transform(() => undefined)),
  gender: z.nativeEnum(Gender).default(Gender.NOT_INFORMED),
  phone: optionalText(20),
  email: z
    .string()
    .trim()
    .email('E-mail inválido')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  notes: optionalText(4000),
  nextReturnAt: isoDateSchema.optional().or(z.literal('').transform(() => undefined)),
});
export type CreatePatientInput = z.input<typeof createPatientSchema>;
export type CreatePatientData = z.output<typeof createPatientSchema>;

export const updatePatientSchema = createPatientSchema.partial();
export type UpdatePatientInput = z.input<typeof updatePatientSchema>;

export const listPatientsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(160).optional(),
  sort: z.enum(['name', 'recent', 'nextReturn']).default('recent'),
  filter: z.enum(['all', 'pending-consent', 'upcoming-return']).default('all'),
});
/** Client-side shape of the query (coerced fields are `unknown` in z.input, so it is declared explicitly). */
export interface ListPatientsQuery {
  search?: string;
  sort?: z.output<typeof listPatientsQuerySchema>['sort'];
  filter?: z.output<typeof listPatientsQuerySchema>['filter'];
  page?: number;
  pageSize?: number;
}

export interface PatientDto {
  id: string;
  fullName: string;
  cpf: string | null;
  birthDate: string | null;
  gender: Gender;
  phone: string | null;
  email: string | null;
  notes: string | null;
  nextReturnAt: string | null;
  hasConsent: boolean;
  sessionsCount: number;
  photosCount: number;
  lastSessionAt: string | null;
  coverPhotoUrl: string | null;
  createdAt: string;
  updatedAt: string;
}
