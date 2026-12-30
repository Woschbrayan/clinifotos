/**
 * Domain enums shared by API, web and mobile.
 * Kept in sync with the Prisma enums in apps/api/prisma/schema.prisma.
 */

export const MemberRole = {
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  PROFESSIONAL: 'PROFESSIONAL',
  ASSISTANT: 'ASSISTANT',
} as const;
export type MemberRole = (typeof MemberRole)[keyof typeof MemberRole];

export const PlanCode = {
  FREE: 'FREE',
  ESSENTIAL: 'ESSENTIAL',
  PRO: 'PRO',
} as const;
export type PlanCode = (typeof PlanCode)[keyof typeof PlanCode];

export const Gender = {
  FEMALE: 'FEMALE',
  MALE: 'MALE',
  OTHER: 'OTHER',
  NOT_INFORMED: 'NOT_INFORMED',
} as const;
export type Gender = (typeof Gender)[keyof typeof Gender];

/** Standardized clinical photo angles, used by framing guides and comparisons. */
export const PhotoAngle = {
  FRONTAL: 'FRONTAL',
  OBLIQUE_LEFT: 'OBLIQUE_LEFT',
  OBLIQUE_RIGHT: 'OBLIQUE_RIGHT',
  PROFILE_LEFT: 'PROFILE_LEFT',
  PROFILE_RIGHT: 'PROFILE_RIGHT',
  DETAIL: 'DETAIL',
  OTHER: 'OTHER',
} as const;
export type PhotoAngle = (typeof PhotoAngle)[keyof typeof PhotoAngle];

/** Suggestions shown as quick chips; treated areas are free text, so any area can be typed. */
export const SUGGESTED_TREATED_AREAS = [
  'Testa',
  'Glabela',
  'Olhos',
  'Olheiras',
  'Nariz',
  'Bochechas',
  'Lábios',
  'Bigode chinês',
  'Queixo',
  'Mandíbula',
  'Pescoço',
  'Rosto inteiro',
] as const;

export const ComparisonLayout = {
  SIDE_BY_SIDE: 'SIDE_BY_SIDE',
  STACKED: 'STACKED',
  SLIDER: 'SLIDER',
} as const;
export type ComparisonLayout = (typeof ComparisonLayout)[keyof typeof ComparisonLayout];

export const PHOTO_ANGLE_LABELS: Record<PhotoAngle, string> = {
  FRONTAL: 'Frontal',
  OBLIQUE_LEFT: 'Oblíqua esquerda',
  OBLIQUE_RIGHT: 'Oblíqua direita',
  PROFILE_LEFT: 'Perfil esquerdo',
  PROFILE_RIGHT: 'Perfil direito',
  DETAIL: 'Detalhe',
  OTHER: 'Outro',
};

export const GENDER_LABELS: Record<Gender, string> = {
  FEMALE: 'Feminino',
  MALE: 'Masculino',
  OTHER: 'Outro',
  NOT_INFORMED: 'Não informado',
};

export const ROLE_LABELS: Record<MemberRole, string> = {
  OWNER: 'Proprietário',
  ADMIN: 'Administrador',
  PROFESSIONAL: 'Profissional',
  ASSISTANT: 'Assistente',
};
