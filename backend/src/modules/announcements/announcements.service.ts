import { Prisma } from '@prisma/client';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import type { CreateAnnouncementInput, UpdateAnnouncementInput } from './announcements.schema.js';

const announcementInclude = {
  vacancy: { select: { id: true, title: true, slug: true } },
} satisfies Prisma.AnnouncementInclude;

type AnnouncementWithVacancy = Prisma.AnnouncementGetPayload<{ include: typeof announcementInclude }>;

function serialize(item: AnnouncementWithVacancy) {
  return {
    id: item.id,
    vacancyId: item.vacancyId,
    vacancyTitle: item.vacancy.title,
    type: item.type,
    title: item.title,
    slug: item.slug,
    body: item.body,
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

export async function createAnnouncement(input: CreateAnnouncementInput, publishedBy: number) {
  const vacancy = await prisma.vacancy.findUnique({ where: { id: input.vacancyId } });
  if (!vacancy) throw new NotFoundError('Lowongan tidak ditemukan.');
  const slug = await uniqueSlug(input.title);
  const item = await prisma.announcement.create({
    data: { ...input, slug, publishedBy },
    include: announcementInclude,
  });
  return serialize(item);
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
