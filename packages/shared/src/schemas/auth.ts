import { z } from 'zod';
import type { MemberRole, PlanCode } from '../enums.js';

const passwordSchema = z
  .string()
  .min(8, 'Mínimo de 8 caracteres')
  .max(128)
  .regex(/[A-Za-z]/, 'Inclua ao menos uma letra')
  .regex(/\d/, 'Inclua ao menos um número');

export const emailSchema = z.string().trim().toLowerCase().email('E-mail inválido').max(254);

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome').max(120),
  email: emailSchema,
  password: passwordSchema,
  clinicName: z.string().trim().min(2, 'Informe o nome da clínica').max(120),
  acceptTerms: z.literal(true, { error: 'Aceite os termos para continuar' }),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Informe a senha'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(20),
  password: passwordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  professionalRegistry: string | null;
  onboardingCompleted: boolean;
}

export interface AuthClinicDto {
  id: string;
  name: string;
  role: MemberRole;
  plan: PlanCode;
}

export interface AuthResponse {
  accessToken: string;
  expiresIn: number;
  user: AuthUserDto;
  clinic: AuthClinicDto;
}
