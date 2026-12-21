import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Prisma, type VacancyStatus } from '@prisma/client';
import { env } from '../../config/env.js';
import { AppError, ConflictError, NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { assertPublishedVersion } from '../forms/forms.service.js';
import type { VacancyCreateInput, VacancyUpdateInput } from './vacancies.schema.js';
import { formationPrefix, getFormationCodeSetting, nextFormationSequence } from '../master-data/master-data.service.js';

export function buildFormationCode(hospitalCode: string, positionCode: string, educationCode: string, sequence: number): string {
  return `${formationPrefix(hospitalCode)}-${positionCode}-${educationCode}-${String(sequence).padStart(3, '0')}`;
}

const vacancyInclude = {
  position: { include: { workUnit: true } },
  workUnit: true,
  educationLevel: true,
} satisfies Prisma.VacancyInclude;

type VacancyWithRelations = Prisma.VacancyGetPayload<{ include: typeof vacancyInclude }>;

function slugify(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
}

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

async function uniqueSlug(title: string): Promise<string> {
  const base = slugify(title) || 'lowongan';
  let slug = base;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const existing = await prisma.vacancy.findUnique({ where: { slug } });
    if (!existing) return slug;
    slug = `${base}-${randomSuffix().toLowerCase()}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

async function uniqueCode(): Promise<string> {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = `VAC-${year}-${randomSuffix()}`;
    const existing = await prisma.vacancy.findUnique({ where: { code } });
    if (!existing) return code;
  }
  return `VAC-${year}-${Date.now().toString(36).toUpperCase()}`;
}

function withOr404(vacancy: VacancyWithRelations | null): VacancyWithRelations {
  if (!vacancy) {
    throw new NotFoundError('Lowongan tidak ditemukan.');
  }
  return vacancy;
}

export async function listAdminVacancies(status?: VacancyStatus) {
  const rows = await prisma.vacancy.findMany({
    where: status ? { status } : undefined,
    include: { ...vacancyInclude, _count: { select: { applications: true } } },
    orderBy: [{ createdAt: 'desc' }],
  });
  return rows.map(({ _count, ...row }) => ({
    ...row,
    applicationsCount: _count.applications,
  }));
}

export async function deleteVacancy(id: number) {
  const vacancy = await prisma.vacancy.findUnique({
    where: { id },
    include: { _count: { select: { applications: true } } },
  });
  if (!vacancy) throw new NotFoundError('Lowongan tidak ditemukan.');

  const applicationCount = vacancy._count.applications;
  if (applicationCount > 0 && vacancy.status !== 'ARCHIVED') {
    throw new ConflictError(
      'VACANCY_HAS_APPLICATIONS',
      'Lowongan tidak dapat dihapus karena sudah ada lamaran. Arsipkan lowongan terlebih dahulu.',
    );
  }

  if (applicationCount === 0) {
    await prisma.vacancy.delete({ where: { id } });
    return;
  }

  // Lowongan terarsip beserta seluruh lamaran dan berkasnya dihapus permanen.
  const documents = await prisma.applicationDocument.findMany({
    where: { application: { vacancyId: id } },
    select: { storagePath: true, extractedTextPath: true },
  });
  await prisma.$transaction(async (tx) => {
    await tx.application.deleteMany({ where: { vacancyId: id } });
    await tx.vacancy.delete({ where: { id } });
  });
  for (const doc of documents) {
    await rm(resolve(env.UPLOAD_DIR, doc.storagePath), { force: true }).catch(() => undefined);
    if (doc.extractedTextPath) {
      await rm(resolve(env.UPLOAD_DIR, doc.extractedTextPath), { force: true }).catch(
        () => undefined,
      );
    }
  }
}

export async function getAdminVacancy(id: number) {
  return withOr404(await prisma.vacancy.findUnique({ where: { id }, include: vacancyInclude }));
}

async function assertEducationLevel(id?: number | null) {
  if (id === undefined || id === null) return null;
  const level = await prisma.educationLevel.findUnique({ where: { id } });
  if (!level || !level.isActive) {
    throw new AppError(400, 'EDUCATION_LEVEL_INVALID', 'Kualifikasi pendidikan tidak ditemukan atau tidak aktif.');
  }
  return level;
}

async function assertEmploymentType(code: string) {
  const employmentType = await prisma.employmentType.findUnique({ where: { code } });
  if (!employmentType || !employmentType.isActive) {
    throw new AppError(
      400,
      'EMPLOYMENT_TYPE_INVALID',
      'Jenis kepegawaian tidak ditemukan atau tidak aktif.',
    );
  }
}

export async function createVacancy(input: VacancyCreateInput, createdBy: number) {
  const position = await prisma.position.findUnique({
    where: { id: input.positionId },
    include: { workUnit: true },
  });
  if (!position || !position.isActive || !position.workUnit.isActive) {
    throw new AppError(400, 'POSITION_INVALID', 'Jabatan tidak ditemukan atau tidak aktif.');
  }
  await assertEmploymentType(input.employmentType);
  const educationLevel = await assertEducationLevel(input.educationLevelId);

  if (input.formTemplateVersionId) {
    await assertPublishedVersion(input.formTemplateVersionId);
  }

  const [code, slug] = await Promise.all([uniqueCode(), uniqueSlug(input.title)]);
  const formationSetting = await getFormationCodeSetting();
  const hospitalCode = formationSetting?.hospitalCode ?? 'RSUD';
  if (!/^\d{3}$/.test(position.positionCode)) {
    throw new AppError(400, 'POSITION_CODE_INVALID', 'Jabatan belum memiliki kode jabatan 3 digit yang valid.');
  }
  if (!educationLevel) {
    throw new AppError(400, 'EDUCATION_LEVEL_REQUIRED', 'Kualifikasi pendidikan wajib ditetapkan untuk membuat kode formasi.');
  }
  const sequence = await nextFormationSequence();
  const formationCode = buildFormationCode(hospitalCode, position.positionCode, educationLevel.code, sequence);

  return prisma.vacancy.create({
    data: {
      code,
      slug,
      title: input.title,
      positionId: position.id,
      workUnitId: position.workUnitId,
      educationLevelId: educationLevel.id,
      formationCode,
      description: input.description,
      employmentType: input.employmentType,
      quota: input.quota,
      location: input.location ?? null,
      openedAt: input.openedAt,
      closedAt: input.closedAt,
      announcementAt: input.announcementAt ?? null,
      formTemplateVersionId: input.formTemplateVersionId ?? null,
      requirements: (input.requirements ?? {}) as Prisma.InputJsonValue,
      scoringWeights: (input.scoringWeights ?? undefined) as Prisma.InputJsonValue | undefined,
      createdBy,
    },
    include: vacancyInclude,
  });
}

export async function updateVacancy(id: number, input: VacancyUpdateInput) {
  const existing = await getAdminVacancy(id);
  if (existing.status !== 'DRAFT') {
    throw new ConflictError('VACANCY_LOCKED', 'Lowongan yang sudah dipublikasikan tidak dapat diubah.');
  }

  if (input.formTemplateVersionId) {
    await assertPublishedVersion(input.formTemplateVersionId);
  }

  if (input.employmentType !== undefined) {
    await assertEmploymentType(input.employmentType);
  }

  if (input.educationLevelId !== undefined) {
    await assertEducationLevel(input.educationLevelId);
  }

  return prisma.vacancy.update({
    where: { id },
    data: {
      title: input.title,
      description: input.description,
      employmentType: input.employmentType,
      quota: input.quota,
      location: input.location,
      openedAt: input.openedAt,
      closedAt: input.closedAt,
      announcementAt: input.announcementAt,
      formTemplateVersionId: input.formTemplateVersionId,
      educationLevelId: input.educationLevelId,
      requirements: input.requirements as Prisma.InputJsonValue | undefined,
      scoringWeights: input.scoringWeights as Prisma.InputJsonValue | undefined,
    },
    include: vacancyInclude,
  });
}

const transitions: Record<string, { from: VacancyStatus[]; to: VacancyStatus }> = {
  publish: { from: ['DRAFT'], to: 'PUBLISHED' },
  close: { from: ['PUBLISHED'], to: 'CLOSED' },
  archive: { from: ['DRAFT', 'CLOSED'], to: 'ARCHIVED' },
};

export async function transitionVacancy(id: number, action: string) {
  const rule = transitions[action];
  if (!rule) {
    throw new AppError(400, 'INVALID_ACTION', 'Aksi tidak dikenal.');
  }
  const existing = await getAdminVacancy(id);
  if (action === 'publish' && !existing.formTemplateVersionId) {
    throw new AppError(
      400,
      'FORM_REQUIRED',
      'Tetapkan formulir yang sudah diterbitkan sebelum menerbitkan lowongan.',
    );
  }
  if (!rule.from.includes(existing.status)) {
    throw new ConflictError(
      'INVALID_TRANSITION',
      `Lowongan berstatus ${existing.status} tidak dapat dilakukan aksi ${action}.`,
    );
  }
  return prisma.vacancy.update({
    where: { id },
    data: { status: rule.to },
    include: vacancyInclude,
  });
}

export async function listPublicVacancies() {
  return prisma.vacancy.findMany({
    where: { status: 'PUBLISHED', closedAt: { gt: new Date() } },
    include: vacancyInclude,
    orderBy: [{ openedAt: 'desc' }],
  });
}

export async function getPublicVacancyBySlug(slug: string) {
  const vacancy = await prisma.vacancy.findFirst({
    where: { slug, status: 'PUBLISHED', closedAt: { gt: new Date() } },
    include: vacancyInclude,
  });
  return withOr404(vacancy);
}
