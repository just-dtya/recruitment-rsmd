import { Prisma } from '@prisma/client';
import { AppError, ConflictError, NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import type { CreateFormTemplateInput, FormSchema } from './forms.schema.js';

export async function listFormTemplates() {
  return prisma.formTemplate.findMany({
    include: { versions: { orderBy: { version: 'desc' } } },
    orderBy: [{ createdAt: 'desc' }],
  });
}

export async function getFormTemplate(id: number) {
  const template = await prisma.formTemplate.findUnique({
    where: { id },
    include: { versions: { orderBy: { version: 'desc' } } },
  });
  if (!template) throw new NotFoundError('Template formulir tidak ditemukan.');
  return template;
}

export async function createFormTemplate(input: CreateFormTemplateInput, createdBy: number) {
  return prisma.formTemplate.create({
    data: { name: input.name, description: input.description ?? null, createdBy },
    include: { versions: true },
  });
}

export async function listFormVersions(status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED') {
  return prisma.formTemplateVersion.findMany({
    where: status ? { status } : undefined,
    include: { formTemplate: { select: { id: true, name: true } } },
    orderBy: [{ formTemplateId: 'asc' }, { version: 'desc' }],
  });
}

export async function getFormVersion(id: number) {
  const version = await prisma.formTemplateVersion.findUnique({
    where: { id },
    include: { formTemplate: { select: { id: true, name: true } } },
  });
  if (!version) throw new NotFoundError('Versi formulir tidak ditemukan.');
  return version;
}

export async function createFormVersion(templateId: number, schema: FormSchema) {
  await getFormTemplate(templateId);
  const latest = await prisma.formTemplateVersion.findFirst({
    where: { formTemplateId: templateId },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  return prisma.formTemplateVersion.create({
    data: {
      formTemplateId: templateId,
      version: (latest?.version ?? 0) + 1,
      schema: schema as unknown as Prisma.InputJsonValue,
    },
  });
}

export async function updateFormVersion(id: number, schema: FormSchema) {
  const version = await getFormVersion(id);
  if (version.status !== 'DRAFT') {
    throw new ConflictError('VERSION_LOCKED', 'Versi yang sudah diterbitkan tidak dapat diubah.');
  }
  return prisma.formTemplateVersion.update({
    where: { id },
    data: { schema: schema as unknown as Prisma.InputJsonValue },
  });
}

export async function publishFormVersion(id: number, publishedBy: number) {
  const version = await getFormVersion(id);
  if (version.status !== 'DRAFT') {
    throw new ConflictError('VERSION_LOCKED', 'Versi ini sudah tidak berstatus draft.');
  }
  return prisma.formTemplateVersion.update({
    where: { id },
    data: { status: 'PUBLISHED', publishedAt: new Date(), publishedBy },
  });
}

export async function deleteFormTemplate(id: number) {
  await getFormTemplate(id);
  const versions = await prisma.formTemplateVersion.findMany({
    where: { formTemplateId: id },
    select: { id: true },
  });
  const versionIds = versions.map((version) => version.id);
  const [vacancyUse, applicationUse] = await Promise.all([
    prisma.vacancy.count({ where: { formTemplateVersionId: { in: versionIds } } }),
    prisma.application.count({ where: { formTemplateVersionId: { in: versionIds } } }),
  ]);
  if (vacancyUse > 0 || applicationUse > 0) {
    throw new ConflictError(
      'FORM_IN_USE',
      'Formulir masih dipakai lowongan atau lamaran dan tidak dapat dihapus.',
    );
  }
  await prisma.formTemplate.delete({ where: { id } });
}

export async function deleteFormVersion(id: number) {
  const version = await getFormVersion(id);
  if (version.status !== 'DRAFT') {
    throw new ConflictError('VERSION_LOCKED', 'Hanya versi draft yang dapat dihapus.');
  }
  const [vacancyUse, applicationUse] = await Promise.all([
    prisma.vacancy.count({ where: { formTemplateVersionId: id } }),
    prisma.application.count({ where: { formTemplateVersionId: id } }),
  ]);
  if (vacancyUse > 0 || applicationUse > 0) {
    throw new ConflictError(
      'FORM_IN_USE',
      'Versi formulir masih dipakai lowongan atau lamaran dan tidak dapat dihapus.',
    );
  }
  await prisma.formTemplateVersion.delete({ where: { id } });
}

export async function assertPublishedVersion(versionId: number) {
  const version = await prisma.formTemplateVersion.findUnique({ where: { id: versionId } });
  if (!version || version.status !== 'PUBLISHED') {
    throw new AppError(400, 'FORM_VERSION_INVALID', 'Versi formulir belum diterbitkan atau tidak ditemukan.');
  }
  return version;
}
