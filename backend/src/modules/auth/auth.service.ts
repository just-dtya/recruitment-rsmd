import { Prisma } from '@prisma/client';
import { generateSecret, generateURI, verify } from 'otplib';
import { decryptSecret, encryptSecret } from '../../lib/crypto.js';
import { AppError, ConflictError } from '../../lib/errors.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';
import type { AuthUser } from './auth.types.js';
import type { RegisterInput } from './auth.schema.js';

export const userAccessInclude = {
  roles: {
    include: {
      role: {
        include: {
          permissions: {
            include: { permission: true },
          },
        },
      },
    },
  },
} satisfies Prisma.UserInclude;

export type UserWithAccess = Prisma.UserGetPayload<{ include: typeof userAccessInclude }>;

export function toAuthUser(user: UserWithAccess): AuthUser {
  const roles = user.roles.map((item) => item.role.name);
  const permissions = [
    ...new Set(
      user.roles.flatMap((item) => item.role.permissions.map((entry) => entry.permission.name)),
    ),
  ];

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roles,
    permissions,
    twoFactorEnabled: user.twoFactorEnabled,
  };
}

export async function findAuthUser(userId: number): Promise<UserWithAccess | null> {
  return prisma.user.findFirst({
    where: { id: userId, isActive: true, deletedAt: null },
    include: userAccessInclude,
  });
}

export async function registerUser(input: RegisterInput, ip?: string): Promise<UserWithAccess> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new ConflictError('EMAIL_TAKEN', 'Email sudah terdaftar.');
  }

  const passwordHash = await hashPassword(input.password);

  try {
    return await prisma.$transaction(async (tx) => {
      const role = await tx.role.upsert({
        where: { name: 'applicant' },
        update: {},
        create: { name: 'applicant', description: 'Pelamar' },
      });

      return tx.user.create({
        data: {
          name: input.name,
          email: input.email,
          phone: input.phone ?? null,
          passwordHash,
          roles: { create: { roleId: role.id } },
          consents: {
            create: {
              type: 'PRIVACY',
              version: '2026-01',
              ip: ip ?? null,
            },
          },
        },
        include: userAccessInclude,
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictError('EMAIL_TAKEN', 'Email sudah terdaftar.');
    }
    throw error;
  }
}

let dummyHash: string | undefined;

async function getDummyHash(): Promise<string> {
  dummyHash ??= await hashPassword('placeholder-password-123');
  return dummyHash;
}

export async function authenticateUser(email: string, password: string): Promise<UserWithAccess> {
  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null },
    include: userAccessInclude,
  });

  const valid = await verifyPassword(user?.passwordHash ?? (await getDummyHash()), password);

  if (!user || !user.isActive || !valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau kata sandi salah.');
  }

  return user;
}

export async function recordSuccessfulLogin(
  user: UserWithAccess,
  meta: { ip?: string; userAgent?: string },
): Promise<void> {
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
    prisma.loginHistory.create({
      data: {
        userId: user.id,
        ip: meta.ip ?? null,
        userAgent: meta.userAgent ?? null,
      },
    }),
  ]);
}

export async function setupTwoFactor(user: { id: number; email: string }) {
  const current = await prisma.user.findUnique({
    where: { id: user.id },
    select: { twoFactorEnabled: true },
  });
  if (current?.twoFactorEnabled) {
    throw new AppError(
      400,
      'TWO_FACTOR_ALREADY_ENABLED',
      'Nonaktifkan 2FA sebelum menyiapkan secret baru.',
    );
  }

  const secret = generateSecret();
  await prisma.user.update({
    where: { id: user.id },
    data: {
      twoFactorSecret: encryptSecret(secret),
      twoFactorEnabled: false,
      twoFactorConfirmedAt: null,
    },
  });

  return {
    secret,
    otpauthUrl: generateURI({
      strategy: 'totp',
      issuer: 'Penerimaan Pegawai',
      label: user.email,
      secret,
    }),
  };
}

export async function verifyTwoFactorCode(encryptedSecret: string, code: string): Promise<boolean> {
  const result = await verify({
    secret: decryptSecret(encryptedSecret),
    token: code,
    epochTolerance: 30,
  });
  return result.valid;
}

export async function enableTwoFactor(userId: number, code: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.twoFactorSecret) {
    throw new AppError(400, 'TWO_FACTOR_NOT_SETUP', '2FA belum disiapkan.');
  }

  if (!(await verifyTwoFactorCode(user.twoFactorSecret, code))) {
    throw new AppError(400, 'INVALID_2FA_CODE', 'Kode 2FA tidak valid.');
  }

  await prisma.user.update({
    where: { id: userId },
    data: { twoFactorEnabled: true, twoFactorConfirmedAt: new Date() },
  });
}

export async function disableTwoFactor(
  userId: number,
  password: string,
  code: string,
): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.twoFactorSecret || !user.twoFactorEnabled) {
    throw new AppError(400, 'TWO_FACTOR_NOT_ENABLED', '2FA belum aktif.');
  }

  if (!(await verifyPassword(user.passwordHash, password))) {
    throw new AppError(400, 'INVALID_PASSWORD', 'Kata sandi salah.');
  }

  if (!(await verifyTwoFactorCode(user.twoFactorSecret, code))) {
    throw new AppError(400, 'INVALID_2FA_CODE', 'Kode 2FA tidak valid.');
  }

  await prisma.user.update({
    where: { id: userId },
    data: { twoFactorEnabled: false, twoFactorSecret: null, twoFactorConfirmedAt: null },
  });
}
