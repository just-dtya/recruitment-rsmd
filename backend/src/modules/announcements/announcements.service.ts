import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { AppError, ConflictError, NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { validateAnnouncementPdf } from './announcements.file.js';
import type { CreateAnnouncementInput, UpdateAnnouncementInput } from './announcements.schema.js';

const announcementInclude = {
  vacancy: { select: { id: true, title: true, slug: true } },
} satisfies Prisma.AnnouncementInclude;

type AnnouncementWithVacancy = Prisma.AnnouncementGetPayload<{ include: typeof announcementInclude }>;

export interface AnnouncementFileInput {
  buffer: Buffer;
  originalName: string;
}

function serialize(item: AnnouncementWithVacancy) {
  return {
    id: item.id,
    vacancyId: item.vacancyId,
    vacancyTitle: item.vacancy.title,
    type: item.type,
    title: item.title,
    slug: item.slug,
    body: item.body,
    hasAttachment: Boolean(item.attachmentPath),
    publishedAt: item.publishedAt,
    isPublic: item.isPublic,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 180);
}

async function uniqueSlug(title: string): Promise<string> {
  const base = slugify(title) || 'pengumuman';
  let slug = base;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const existing = await prisma.announcement.findUnique({ where: { slug } });
    if (!existing) return slug;
    slug = `${base}-${Math.random().toString(36).slice(2, 8)}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

function attachmentDirectory() {
  return resolve(env.UPLOAD_DIR, 'announcements');
}

function resolveStoredAttachment(relativePath: string) {
  const root = resolve(env.UPLOAD_DIR);
  const target = resolve(root, relativePath);
  if (target !== root && !target.startsWith(`${root}/`) && !target.startsWith(`${root}\\`)) {
    throw new AppError(400, 'FILE_INVALID', 'Lokasi lampiran tidak valid.');
  }
  return target;
}

async function saveAttachment(file: AnnouncementFileInput): Promise<string> {
  await validateAnnouncementPdf(file.buffer);
  const relativePath = `announcements/${randomUUID()}.pdf`;
  await mkdir(attachmentDirectory(), { recursive: true });
  await writeFile(resolveStoredAttachment(relativePath), file.buffer);
  return relativePath;
}

async function removeStoredAttachment(relativePath: string | null | undefined) {
  if (!relativePath) return;
  try {
    await rm(resolveStoredAttachment(relativePath), { force: true });
  } catch {
    // Pembersihan berkas bersifat best-effort.
  }
}

async function getRow(id: number) {
  const item = await prisma.announcement.findUnique({ where: { id }, include: announcementInclude });
  if (!item) throw new NotFoundError('Pengumuman tidak ditemukan.');
  return item;
}

export async function listAdminAnnouncements(vacancyId?: number) {
  const items = await prisma.announcement.findMany({
    where: vacancyId ? { vacancyId } : undefined,
    include: announcementInclude,
    orderBy: [{ createdAt: 'desc' }],
  });
  return items.map(serialize);
}

export async function createAnnouncement(
  input: CreateAnnouncementInput,
  publishedBy: number,
  file?: AnnouncementFileInput | null,
) {
  const vacancy = await prisma.vacancy.findUnique({ where: { id: input.vacancyId } });
  if (!vacancy) throw new NotFoundError('Lowongan tidak ditemukan.');
  const slug = await uniqueSlug(input.title);
  const attachmentPath = file ? await saveAttachment(file) : null;
  try {
    const item = await prisma.announcement.create({
      data: {
        ...input,
        slug,
        publishedBy,
        ...(attachmentPath ? { attachmentPath } : {}),
      },
      include: announcementInclude,
    });
    return serialize(item);
  } catch (error) {
    await removeStoredAttachment(attachmentPath);
    throw error;
  }
}

export async function updateAnnouncement(id: number, input: UpdateAnnouncementInput) {
  const item = await getRow(id);
  if (item.publishedAt) {
    throw new ConflictError('ANNOUNCEMENT_LOCKED', 'Pengumuman yang sudah terbit tidak dapat diubah. Tarik dulu untuk mengubah.');
  }
  if (input.vacancyId) {
    const vacancy = await prisma.vacancy.findUnique({ where: { id: input.vacancyId } });
    if (!vacancy) throw new NotFoundError('Lowongan tidak ditemukan.');
  }
  const updated = await prisma.announcement.update({
    where: { id },
    data: input,
    include: announcementInclude,
  });
  return serialize(updated);
}

export async function uploadAnnouncementAttachment(id: number, file: AnnouncementFileInput) {
  const item = await getRow(id);
  if (item.publishedAt) {
    throw new ConflictError(
      'ANNOUNCEMENT_LOCKED',
      'Pengumuman yang sudah terbit tidak dapat diubah. Tarik dulu untuk mengganti lampiran.',
    );
  }
  const attachmentPath = await saveAttachment(file);
  try {
    const updated = await prisma.announcement.update({
      where: { id },
      data: { attachmentPath },
      include: announcementInclude,
    });
    await removeStoredAttachment(item.attachmentPath);
    return serialize(updated);
  } catch (error) {
    await removeStoredAttachment(attachmentPath);
    throw error;
  }
}

export async function removeAnnouncementAttachment(id: number) {
  const item = await getRow(id);
  if (item.publishedAt) {
    throw new ConflictError(
      'ANNOUNCEMENT_LOCKED',
      'Pengumuman yang sudah terbit tidak dapat diubah. Tarik dulu untuk menghapus lampiran.',
    );
  }
  const updated = await prisma.announcement.update({
    where: { id },
    data: { attachmentPath: null },
    include: announcementInclude,
  });
  await removeStoredAttachment(item.attachmentPath);
  return serialize(updated);
}

export async function getAnnouncementAttachmentById(id: number) {
  const item = await getRow(id);
  if (!item.attachmentPath) throw new NotFoundError('Lampiran pengumuman tidak ditemukan.');
  let buffer: Buffer;
  try {
    buffer = await readFile(resolveStoredAttachment(item.attachmentPath));
  } catch {
    throw new NotFoundError('Lampiran pengumuman tidak ditemukan.');
  }
  return { buffer, filename: `pengumuman-${item.slug}.pdf` };
}

export async function getPublicAnnouncementAttachment(slug: string) {
  const item = await prisma.announcement.findFirst({
    where: { slug, isPublic: true, publishedAt: { lte: new Date(), not: null } },
    select: { attachmentPath: true, slug: true },
  });
  if (!item?.attachmentPath) {
    throw new NotFoundError('Lampiran pengumuman tidak ditemukan.');
  }
  let buffer: Buffer;
  try {
    buffer = await readFile(resolveStoredAttachment(item.attachmentPath));
  } catch {
    throw new NotFoundError('Lampiran pengumuman tidak ditemukan.');
  }
  return { buffer, filename: `pengumuman-${item.slug}.pdf` };
}

export async function publishAnnouncement(id: number, publishedBy: number) {
  const item = await getRow(id);
  if (item.publishedAt) {
    throw new ConflictError('ALREADY_PUBLISHED', 'Pengumuman ini sudah terbit.');
  }
  const updated = await prisma.announcement.update({
    where: { id },
    data: { publishedAt: new Date(), publishedBy, isPublic: true },
    include: announcementInclude,
  });
  return serialize(updated);
}

export async function unpublishAnnouncement(id: number) {
  const item = await getRow(id);
  if (!item.publishedAt) {
    throw new ConflictError('NOT_PUBLISHED', 'Pengumuman ini belum terbit.');
  }
  const updated = await prisma.announcement.update({
    where: { id },
    data: { publishedAt: null, isPublic: false },
    include: announcementInclude,
  });
  return serialize(updated);
}

export async function deleteAnnouncement(id: number) {
  const item = await getRow(id);
  if (item.publishedAt) {
    throw new ConflictError('ANNOUNCEMENT_LOCKED', 'Pengumuman yang sudah terbit tidak dapat dihapus. Tarik dulu.');
  }
  await prisma.announcement.delete({ where: { id } });
  await removeStoredAttachment(item.attachmentPath);
}

export async function listPublicAnnouncements() {
  const items = await prisma.announcement.findMany({
    where: { isPublic: true, publishedAt: { lte: new Date(), not: null } },
    include: announcementInclude,
    orderBy: [{ publishedAt: 'desc' }],
  });
  return items.map(serialize);
}

export async function getPublicAnnouncementBySlug(slug: string) {
  const item = await prisma.announcement.findFirst({
    where: { slug, isPublic: true, publishedAt: { lte: new Date(), not: null } },
    include: announcementInclude,
  });
  if (!item) throw new NotFoundError('Pengumuman tidak ditemukan.');
  return serialize(item);
}
