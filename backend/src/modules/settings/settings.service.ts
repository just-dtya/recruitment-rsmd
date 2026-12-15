import { Prisma } from '@prisma/client';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { hashPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';
import { redis } from '../../lib/redis.js';
import type {
  ChangeManagedUserPasswordInput,
  CreateManagedUserInput,
  UpdateManagedUserInput,
} from './settings.schema.js';

export async function listSettings() {
  return prisma.setting.findMany({ orderBy: [{ key: 'asc' }] });
}

export async function getPublicSiteIdentity() {
  const rows = await prisma.setting.findMany({
    where: { key: { in: ['site.name', 'site.institution'] } },
  });
  const byKey = new Map(
    rows.map((row) => [
      row.key,
      typeof row.value === 'string' && row.value.trim() ? row.value : null,
    ]),
  );
  return {
    siteName: byKey.get('site.name') ?? 'Penerimaan Pegawai',
    institutionName: byKey.get('site.institution') ?? 'Instansi Pemerintah',
  };
}

export async function upsertSetting(key: string, value: unknown, updatedBy: number) {
  return prisma.setting.upsert({
    where: { key },
    update: { value: value as Prisma.InputJsonValue, updatedBy },
    create: { key, value: value as Prisma.InputJsonValue, updatedBy },
  });
}

async function resolveRoles(roleNames: string[]) {
  const roles = await prisma.role.findMany({ where: { name: { in: roleNames } } });
  if (roles.length !== roleNames.length) {
    throw new NotFoundError('Peran tidak ditemukan. Jalankan seed terlebih dahulu.');
  }
  return roles;
}

export async function createManagedUser(input: CreateManagedUserInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new ConflictError('EMAIL_TAKEN', 'Email sudah terdaftar.');
  }
  const roles = await resolveRoles(input.roles);
  const passwordHash = await hashPassword(input.password);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        roles: { create: roles.map((role) => ({ roleId: role.id })) },
      },
      include: { roles: { include: { role: true } } },
    });
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      isActive: user.isActive,
      roles: user.roles.map((entry) => entry.role.name),
    };
  });
}

export async function updateManagedUser(id: number, input: UpdateManagedUserInput) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    throw new NotFoundError('Pengguna tidak ditemukan.');
  }

  const roles = input.roles ? await resolveRoles(input.roles) : null;

  const user = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id },
      data: {
        ...(input.name ? { name: input.name } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: { roles: { include: { role: true } } },
    });
    if (roles) {
      await tx.userRole.deleteMany({ where: { userId: id } });
      await tx.userRole.createMany({
        data: roles.map((role) => ({ userId: id, roleId: role.id })),
      });
    }
    return updated;
  });

  const refreshed = await prisma.user.findUniqueOrThrow({
    where: { id },
    include: { roles: { include: { role: true } } },
  });
  void user;
  return {
    id: refreshed.id,
    name: refreshed.name,
    email: refreshed.email,
    isActive: refreshed.isActive,
    roles: refreshed.roles.map((entry) => entry.role.name),
  };
}

async function revokeUserSessions(userId: number, keepSessionId?: string) {
  if (!redis.isOpen) return;
  try {
    const keys = await redis.keys('pp:sess:*');
    for (const key of keys) {
      const sessionId = key.slice('pp:sess:'.length);
      if (keepSessionId && sessionId === keepSessionId) continue;
      const raw = await redis.get(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as { userId?: number };
        if (parsed.userId === userId) await redis.del(key);
      } catch {
        // Baris sesi tidak terbaca diabaikan.
      }
    }
  } catch {
    // Pencabutan sesi bersifat best-effort; kegagalan Redis tidak menggagalkan ganti password.
  }
}

export async function changeManagedUserPassword(
  id: number,
  input: ChangeManagedUserPasswordInput,
  keepSessionId?: string,
) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    throw new NotFoundError('Pengguna tidak ditemukan.');
  }

  const passwordHash = await hashPassword(input.password);
  const updated = await prisma.user.update({
    where: { id },
    data: { passwordHash },
    include: { roles: { include: { role: true } } },
  });

  await revokeUserSessions(id, keepSessionId);

  return {
    id: updated.id,
    name: updated.name,
    email: updated.email,
    isActive: updated.isActive,
    roles: updated.roles.map((entry) => entry.role.name),
  };
}
