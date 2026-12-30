import { randomUUID } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import type {
  AuthClinicDto,
  AuthUserDto,
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '@clinifotos/shared';
import type { Clinic, Membership, Plan, User } from '@prisma/client';
import { env } from '../../core/config/env.js';
import { prisma } from '../../core/db/prisma.js';
import { badRequest, conflict, unauthorized } from '../../core/errors/app-error.js';
import { mailer } from '../../core/mail/mailer.js';
import { generateOpaqueToken, hashToken } from './tokens.js';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DUMMY_HASH = await hash('dummy-password-for-timing');

interface ClientInfo {
  ip?: string;
  userAgent?: string;
}

type MembershipWithClinic = Membership & { clinic: Clinic & { plan: Plan } };

export interface AuthSession {
  user: AuthUserDto;
  clinic: AuthClinicDto;
  refreshToken: string;
}

export function toAuthUser(user: User): AuthUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    professionalRegistry: user.professionalRegistry,
    onboardingCompleted: user.onboardingCompletedAt !== null,
  };
}

function toAuthClinic(membership: MembershipWithClinic): AuthClinicDto {
  return {
    id: membership.clinic.id,
    name: membership.clinic.name,
    role: membership.role,
    plan: membership.clinic.plan.code,
  };
}

async function issueRefreshToken(
  userId: string,
  clinicId: string,
  client: ClientInfo,
  familyId: string = randomUUID(),
) {
  const token = generateOpaqueToken();
  await prisma.refreshToken.create({
    data: {
      userId,
      clinicId,
      familyId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * DAY_MS),
      ip: client.ip,
      userAgent: client.userAgent?.slice(0, 255),
    },
  });
  return token;
}

async function findMembership(userId: string, clinicId?: string): Promise<MembershipWithClinic> {
  const membership = await prisma.membership.findFirst({
    where: { userId, clinicId, clinic: { deletedAt: null } },
    include: { clinic: { include: { plan: true } } },
    orderBy: { createdAt: 'asc' },
  });
  if (!membership) throw unauthorized('Usuário sem clínica ativa');
  return membership;
}

export const authService = {
  async register(input: RegisterInput, client: ClientInfo): Promise<AuthSession> {
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) throw conflict('Este e-mail já está cadastrado');

    const freePlan = await prisma.plan.findUniqueOrThrow({ where: { code: 'FREE' } });
    const passwordHash = await hash(input.password);

    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        memberships: {
          create: { role: 'OWNER', clinic: { create: { name: input.clinicName, planId: freePlan.id } } },
        },
      },
    });

    const membership = await findMembership(user.id);
    const refreshToken = await issueRefreshToken(user.id, membership.clinicId, client);
    return { user: toAuthUser(user), clinic: toAuthClinic(membership), refreshToken };
  },

  async login(input: LoginInput, client: ClientInfo): Promise<AuthSession> {
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    // Verify against a dummy hash when the user doesn't exist to keep timing uniform.
    const valid = user
      ? await verify(user.passwordHash, input.password)
      : await verify(DUMMY_HASH, input.password).then(() => false);
    if (!user || !valid) throw unauthorized('E-mail ou senha incorretos');

    const membership = await findMembership(user.id);
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const refreshToken = await issueRefreshToken(user.id, membership.clinicId, client);
    return { user: toAuthUser(user), clinic: toAuthClinic(membership), refreshToken };
  },

  /** Rotates the refresh token. Reuse of an already-rotated token revokes the whole family. */
  async refresh(token: string, client: ClientInfo): Promise<AuthSession> {
    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (!stored) throw unauthorized();

    if (stored.revokedAt) {
      await prisma.refreshToken.updateMany({
        where: { familyId: stored.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw unauthorized('Sessão encerrada por segurança');
    }
    if (stored.expiresAt < new Date()) throw unauthorized('Sessão expirada');

    const membership = await findMembership(stored.userId, stored.clinicId);
    await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
    const refreshToken = await issueRefreshToken(stored.userId, stored.clinicId, client, stored.familyId);
    return { user: toAuthUser(stored.user), clinic: toAuthClinic(membership), refreshToken };
  },

  async logout(token: string | undefined) {
    if (!token) return;
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async me(userId: string, clinicId: string) {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const membership = await findMembership(userId, clinicId);
    return { user: toAuthUser(user), clinic: toAuthClinic(membership) };
  },

  async forgotPassword(email: string) {
    const user = await prisma.user.findUnique({ where: { email } });
    // Always succeed silently to avoid account enumeration.
    if (!user) return;

    const token = generateOpaqueToken();
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      },
    });

    const link = `${env.WEB_ORIGIN}/redefinir-senha?token=${token}`;
    await mailer.send({
      to: user.email,
      subject: 'Clinifotos — redefinição de senha',
      text: `Olá, ${user.name}!\n\nPara criar uma nova senha, acesse:\n${link}\n\nO link expira em 1 hora.`,
    });
  },

  async resetPassword(input: ResetPasswordInput) {
    const stored = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(input.token) },
    });
    if (!stored || stored.usedAt || stored.expiresAt < new Date()) {
      throw badRequest('Link de redefinição inválido ou expirado');
    }

    const passwordHash = await hash(input.password);
    await prisma.$transaction([
      prisma.user.update({ where: { id: stored.userId }, data: { passwordHash } }),
      prisma.passwordResetToken.update({ where: { id: stored.id }, data: { usedAt: new Date() } }),
      prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  },

  async changePassword(userId: string, input: ChangePasswordInput) {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verify(user.passwordHash, input.currentPassword))) throw badRequest('Senha atual incorreta');
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hash(input.newPassword) },
    });
  },
};
