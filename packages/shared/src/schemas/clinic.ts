import { z } from 'zod';
import { PlanCode } from '../enums.js';
import { optionalText } from './common.js';

export const updateClinicSchema = z.object({
  name: z.string().trim().min(2).max(120),
  document: optionalText(20),
  phone: optionalText(20),
  email: z
    .string()
    .trim()
    .email('E-mail inválido')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  address: optionalText(240),
  instagram: optionalText(60),
});
export type UpdateClinicInput = z.infer<typeof updateClinicSchema>;

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  professionalRegistry: optionalText(40),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const completeOnboardingSchema = z.object({
  clinic: updateClinicSchema,
  profile: updateProfileSchema,
});
export type CompleteOnboardingInput = z.infer<typeof completeOnboardingSchema>;

export interface PlanDto {
  code: PlanCode;
  name: string;
  storageLimitBytes: number;
  maxPatients: number | null;
  features: string[];
  priceCents: number;
}

export interface ClinicDto {
  id: string;
  name: string;
  document: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  instagram: string | null;
  logoUrl: string | null;
  createdAt: string;
}

export interface ClinicUsageDto {
  plan: PlanDto;
  storageUsedBytes: number;
  /** Plan storage + extra packs. */
  storageLimitBytes: number;
  extraStoragePacks: number;
  /** Plan price + extra packs, per month. */
  monthlyTotalCents: number;
  patientsCount: number;
  photosCount: number;
  sessionsCount: number;
}

const GB = 1024 ** 3;

/** One extra storage pack: added on top of any plan, billed monthly. */
export const STORAGE_ADDON_PACK = { sizeBytes: 50 * GB, priceCents: 2000 } as const;
export const MAX_STORAGE_ADDON_PACKS = 40;

export const PLAN_FEATURE_LABELS: Record<string, string> = {
  export_logo: 'Logo e marca d’água nas exportações',
  face_analysis: 'Análise facial com IA',
  web_panel: 'Painel web completo',
  team: 'Equipe com vários profissionais',
};

export const changePlanSchema = z.object({ plan: z.nativeEnum(PlanCode) });
export type ChangePlanInput = z.infer<typeof changePlanSchema>;

export const updateStorageAddonsSchema = z.object({
  packs: z.number().int().min(0).max(MAX_STORAGE_ADDON_PACKS),
});
export type UpdateStorageAddonsInput = z.infer<typeof updateStorageAddonsSchema>;

export function formatPrice(cents: number) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
