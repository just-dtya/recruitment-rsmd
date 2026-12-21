import { createHash, randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Prisma, type ApplicationStatus } from '@prisma/client';
import { fileTypeFromBuffer } from 'file-type';
import { env } from '../../config/env.js';
import { AppError, ConflictError, NotFoundError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { prisma } from '../../lib/prisma.js';
import type { FormSchema } from '../forms/forms.schema.js';

const applicationInclude = {
  vacancy: { include: { position: true, workUnit: true, educationLevel: true } },
  formTemplateVersion: { include: { formTemplate: true } },
  submission: true,
  documents: {
    include: { documentType: true },
    orderBy: [{ createdAt: 'asc' as const }],
  },
  statusHistories: {
    where: { isPublic: true },
    orderBy: [{ createdAt: 'asc' as const }],
  },
} satisfies Prisma.ApplicationInclude;

type ApplicationWithRelations = Prisma.ApplicationGetPayload<{ include: typeof applicationInclude }>;

export interface FieldError {
  path: string;
  message: string;
}

const MIME_EXTENSION: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

export function validateAnswers(
  schema: FormSchema,
  answers: Record<string, unknown>,
  uploadedFieldKeys: Set<string>,
): FieldError[] {
  const errors: FieldError[] = [];

  for (const section of schema.sections) {
    for (const field of section.fields) {
      const value = answers[field.key];
      const empty =
        value === undefined ||
        value === null ||
        (typeof value === 'string' && value.trim() === '') ||
        (Array.isArray(value) && value.length === 0);

      if (field.type === 'file') {
        if (field.required && !uploadedFieldKeys.has(field.key)) {
          errors.push({ path: `answers.${field.key}`, message: `${field.label} wajib diunggah.` });
        }
        continue;
      }

      if (field.required && empty) {
        errors.push({ path: `answers.${field.key}`, message: `${field.label} wajib diisi.` });
        continue;
      }
      if (empty) continue;

      if (field.type === 'number' && !Number.isFinite(Number(value))) {
        errors.push({ path: `answers.${field.key}`, message: `${field.label} harus berupa angka.` });
      }
      if (field.type === 'date' && Number.isNaN(Date.parse(String(value)))) {
        errors.push({ path: `answers.${field.key}`, message: `${field.label} harus berupa tanggal yang valid.` });
      }
      if (field.type === 'datetime' && Number.isNaN(Date.parse(String(value)))) {
        errors.push({ path: `answers.${field.key}`, message: `${field.label} harus berupa tanggal dan waktu yang valid.` });
      }
      if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value))) {
        errors.push({ path: `answers.${field.key}`, message: `${field.label} harus berupa alamat email yang valid.` });
      }
      if (field.type === 'url') {
        const validUrl = (() => {
          try {
            new URL(String(value));
            return true;
          } catch {
            return false;
          }
        })();
        if (!validUrl) {
          errors.push({ path: `answers.${field.key}`, message: `${field.label} harus berupa URL yang valid.` });
        }
      }
      if (field.type === 'phone') {
        const digits = String(value).replace(/\D/g, '');
        if (digits.length < 9 || digits.length > 16) {
          errors.push({ path: `answers.${field.key}`, message: `${field.label} harus berupa nomor telepon yang valid.` });
        }
      }
      if (field.type === 'currency') {
        const numeric = Number(String(value).replace(/[^\d-]/g, ''));
        if (!Number.isFinite(numeric) || numeric < 0) {
          errors.push({ path: `answers.${field.key}`, message: `${field.label} harus berupa nominal uang yang valid.` });
        }
      }
      if (field.type === 'select' && field.options && !field.options.includes(String(value))) {
        errors.push({ path: `answers.${field.key}`, message: `${field.label}: pilihan tidak dikenal.` });
      }
      if (field.type === 'radio' && field.options && !field.options.includes(String(value))) {
        errors.push({ path: `answers.${field.key}`, message: `${field.label}: pilihan tidak dikenal.` });
      }
      if (field.type === 'multi_select') {
        if (!Array.isArray(value)) {
          errors.push({ path: `answers.${field.key}`, message: `${field.label} harus berupa daftar pilihan.` });
        } else if (
          field.options &&
          value.some((item) => !field.options?.includes(String(item)))
        ) {
          errors.push({ path: `answers.${field.key}`, message: `${field.label}: pilihan tidak dikenal.` });
        }
      }
      if (field.type === 'checkbox' && typeof value !== 'boolean') {
        errors.push({ path: `answers.${field.key}`, message: `${field.label} harus berupa pilihan ya atau tidak.` });
      }
    }
  }

  return errors;
}

function serializeDocument(doc: ApplicationWithRelations['documents'][number]) {
  return {
    id: doc.id,
    applicationId: doc.applicationId,
    documentTypeId: doc.documentTypeId,
    documentTypeName: doc.documentType.name,
    fieldKey: doc.fieldKey,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    sizeBytes: Number(doc.sizeBytes),
    checksum: doc.checksum,
    status: doc.status,
    ocrStatus: doc.ocrStatus,
    createdAt: doc.createdAt,
  };
}

function toDetail(app: ApplicationWithRelations) {
  return {
    id: app.id,
    code: app.code,
    status: app.status,
    participantNo: app.participantNo,
    vacancy: {
      id: app.vacancy.id,
      title: app.vacancy.title,
      slug: app.vacancy.slug,
      code: app.vacancy.code,
      formationCode: app.vacancy.formationCode,
      educationLevel: app.vacancy.educationLevel
        ? {
            id: app.vacancy.educationLevel.id,
            code: app.vacancy.educationLevel.code,
            name: app.vacancy.educationLevel.name,
          }
        : null,
      position: app.vacancy.position.name,
      workUnit: app.vacancy.workUnit.name,
      quota: app.vacancy.quota,
      location: app.vacancy.location,
      employmentType: app.vacancy.employmentType,
      openedAt: app.vacancy.openedAt,
      closedAt: app.vacancy.closedAt,
      announcementAt: app.vacancy.announcementAt,
      description: app.vacancy.description,
    },
    formSchema: app.formTemplateVersion.schema as unknown as FormSchema,
    answers: ((app.submission?.answers ?? {}) as Record<string, unknown>),
    documents: app.documents.map(serializeDocument),
    timeline: app.statusHistories.map((item) => ({
      status: item.toStatus,
      note: item.note,
      at: item.createdAt,
    })),
    submittedAt: app.submittedAt,
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
  };
}

async function uniqueApplicationCode(): Promise<string> {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
    const code = `APP-${year}-${suffix}`;
    const existing = await prisma.application.findUnique({ where: { code } });
    if (!existing) return code;
  }
  return `APP-${year}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

async function getMine(userId: number, code: string) {
  const app = await prisma.application.findFirst({
    where: { code, userId },
    include: applicationInclude,
  });
  if (!app) throw new NotFoundError('Lamaran tidak ditemukan.');
  return app;
}

async function addHistory(
  tx: Prisma.TransactionClient,
  applicationId: number,
  fromStatus: ApplicationStatus | null,
  toStatus: ApplicationStatus,
  actorId: number,
  note: string,
  isPublic: boolean,
) {
  return tx.applicationStatusHistory.create({
    data: {
      applicationId,
      fromStatus: fromStatus ?? undefined,
      toStatus,
      actorId,
      note,
      isPublic,
    },
  });
}

export async function createApplication(userId: number, vacancyId: number) {
  const vacancy = await prisma.vacancy.findUnique({ where: { id: vacancyId } });
  if (!vacancy) throw new NotFoundError('Lowongan tidak ditemukan.');

  const now = new Date();
  if (vacancy.status !== 'PUBLISHED' || now < vacancy.openedAt || now >= vacancy.closedAt) {
    throw new ConflictError('VACANCY_NOT_OPEN', 'Pendaftaran lowongan ini belum dibuka atau sudah ditutup.');
  }
  if (!vacancy.formTemplateVersionId) {
    throw new ConflictError('FORM_NOT_CONFIGURED', 'Lowongan ini belum memiliki formulir.');
  }

  const existing = await prisma.application.findFirst({
    where: { userId, vacancyId, status: { not: 'WITHDRAWN' } },
  });
  if (existing) {
    throw new ConflictError('ALREADY_APPLIED', 'Anda sudah memiliki lamaran aktif untuk lowongan ini.');
  }

  const version = await prisma.formTemplateVersion.findUniqueOrThrow({
    where: { id: vacancy.formTemplateVersionId },
  });
  const code = await uniqueApplicationCode();

  const created = await prisma.$transaction(async (tx) => {
    const application = await tx.application.create({
      data: {
        code,
        vacancyId,
        userId,
        formTemplateVersionId: vacancy.formTemplateVersionId!,
      },
    });
    await tx.formSubmission.create({
      data: {
        applicationId: application.id,
        formTemplateVersionId: vacancy.formTemplateVersionId!,
        answers: {},
        schemaSnapshot: version.schema as Prisma.InputJsonValue,
        submittedAt: now,
      },
    });
    await addHistory(tx, application.id, null, 'DRAFT', userId, 'Lamaran dibuat', false);
    return application;
  });

  return toDetail(await getMine(userId, created.code));
}

export async function listMyApplications(userId: number) {
  const apps = await prisma.application.findMany({
    where: { userId },
    include: {
      vacancy: { select: { id: true, title: true, slug: true, status: true, closedAt: true } },
    },
    orderBy: [{ updatedAt: 'desc' }],
  });
  return apps.map((app) => ({
    id: app.id,
    code: app.code,
    status: app.status,
    submittedAt: app.submittedAt,
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
    vacancy: app.vacancy,
  }));
}

export async function getMyApplication(userId: number, code: string) {
  return toDetail(await getMine(userId, code));
}

export async function saveDraft(userId: number, code: string, answers: Record<string, unknown>) {
  const app = await getMine(userId, code);
  if (app.status !== 'DRAFT') {
    throw new ConflictError('APPLICATION_LOCKED', 'Lamaran yang sudah dikirim tidak dapat diubah.');
  }
  const current = (app.submission?.answers ?? {}) as Record<string, unknown>;
  await prisma.formSubmission.update({
    where: { applicationId: app.id },
    data: { answers: { ...current, ...answers } as Prisma.InputJsonValue },
  });
  return toDetail(await getMine(userId, code));
}

export const MAX_UPLOAD_BYTES = 1024 * 1024;

export interface UploadInput {
  documentTypeId: number;
  fieldKey?: string;
  buffer: Buffer;
  originalName: string;
}

export async function uploadDocument(userId: number, code: string, input: UploadInput) {
  const app = await getMine(userId, code);
  if (app.status !== 'DRAFT') {
    throw new ConflictError('APPLICATION_LOCKED', 'Berkas hanya dapat diubah saat lamaran masih draft.');
  }

  const documentType = await prisma.documentType.findUnique({ where: { id: input.documentTypeId } });
  if (!documentType || !documentType.isActive) {
    throw new NotFoundError('Jenis dokumen tidak ditemukan.');
  }

  const detected = await fileTypeFromBuffer(input.buffer);
  if (!detected) {
    throw new AppError(400, 'FILE_INVALID', 'Jenis berkas tidak dapat dikenali.');
  }
  const allowed = Array.isArray(documentType.allowedMime) ? (documentType.allowedMime as string[]) : [];
  if (allowed.length > 0 && !allowed.includes(detected.mime)) {
    throw new AppError(400, 'FILE_TYPE_NOT_ALLOWED', `Jenis berkas tidak diizinkan untuk ${documentType.name}.`);
  }
  if (input.buffer.length > MAX_UPLOAD_BYTES) {
    throw new AppError(400, 'FILE_TOO_LARGE', 'Ukuran berkas melebihi batas maksimal 1 MB.');
  }

  const storagePath = `${randomUUID()}${MIME_EXTENSION[detected.mime] ?? '.bin'}`;
  const dir = resolve(env.UPLOAD_DIR);
  await mkdir(dir, { recursive: true });
  await writeFile(resolve(dir, storagePath), input.buffer);

  const document = await prisma.applicationDocument.create({
    data: {
      applicationId: app.id,
      documentTypeId: documentType.id,
      fieldKey: input.fieldKey ?? null,
      originalName: input.originalName.slice(0, 255),
      storagePath,
      mimeType: detected.mime,
      sizeBytes: BigInt(input.buffer.length),
      checksum: createHash('sha256').update(input.buffer).digest('hex'),
      status: 'PENDING',
      ocrStatus: documentType.requiresOcr ? 'PENDING' : 'SKIPPED',
    },
    include: { documentType: true },
  });

  if (documentType.requiresOcr) {
    try {
      const { ocrQueue } = await import('../../queues/index.js');
      await ocrQueue.add('ocr-document', { applicationId: app.id, documentId: document.id });
    } catch (error) {
      logger.warn({ err: error, documentId: document.id }, 'Antrian OCR tidak tersedia');
    }
  }

  return serializeDocument(document);
}

export async function deleteDocument(userId: number, code: string, documentId: number) {
  const app = await getMine(userId, code);
  if (app.status !== 'DRAFT') {
    throw new ConflictError('APPLICATION_LOCKED', 'Berkas hanya dapat diubah saat lamaran masih draft.');
  }
  const doc = await prisma.applicationDocument.findFirst({
    where: { id: documentId, applicationId: app.id },
  });
  if (!doc) throw new NotFoundError('Berkas tidak ditemukan.');
  await prisma.applicationDocument.delete({ where: { id: doc.id } });
  await rm(resolve(env.UPLOAD_DIR, doc.storagePath), { force: true }).catch(() => undefined);
}

export async function getDocumentFile(userId: number, code: string, documentId: number) {
  const app = await getMine(userId, code);
  const doc = await prisma.applicationDocument.findFirst({
    where: { id: documentId, applicationId: app.id },
  });
  if (!doc) throw new NotFoundError('Berkas tidak ditemukan.');
  return doc;
}

export function buildParticipantNo(
  formationCode: string,
  participantCode?: string | number | null,
  educationCode?: string | null,
  educationSortOrder?: number | null,
): string {
  const digitsOnly = (value: string | number | null | undefined) =>
    String(value ?? '').replace(/\D/g, '');
  const [hospital = '', position = '', education = '', ...sequenceParts] =
    formationCode.split('-');
  const educationDigits =
    digitsOnly(participantCode) ||
    digitsOnly(educationCode) ||
    digitsOnly(education) ||
    (educationSortOrder != null ? String(educationSortOrder) : '');
  return [
    digitsOnly(hospital),
    digitsOnly(position),
    educationDigits,
    digitsOnly(sequenceParts.join('')),
  ].join('');
}

export async function submitApplication(userId: number, code: string) {
  const app = await getMine(userId, code);
  if (app.status === 'SUBMITTED') {
    throw new ConflictError('ALREADY_SUBMITTED', 'Lamaran ini sudah dikirim.');
  }
  if (app.status !== 'DRAFT') {
    throw new ConflictError('APPLICATION_LOCKED', 'Lamaran tidak dalam status draft.');
  }

  const schema = app.formTemplateVersion.schema as unknown as FormSchema;
  const answers = (app.submission?.answers ?? {}) as Record<string, unknown>;
  const uploadedFieldKeys = new Set(
    app.documents.map((doc) => doc.fieldKey).filter((key): key is string => Boolean(key)),
  );
  const errors = validateAnswers(schema, answers, uploadedFieldKeys);

  const mandatoryDocs = await prisma.vacancyDocument.findMany({
    where: { vacancyId: app.vacancyId, isMandatory: true },
    include: { documentType: true },
  });
  for (const required of mandatoryDocs) {
    const has = app.documents.some((doc) => doc.documentTypeId === required.documentTypeId);
    if (!has) {
      // Field file pada form yang sudah menunjuk jenis dokumen ini
      // dihitung pada validasi field di atas.
      const coveredByField = schema.sections.some((section) =>
        section.fields.some(
          (field) => field.type === 'file' && field.documentTypeId === required.documentTypeId,
        ),
      );
      if (!coveredByField) {
        errors.push({
          path: `documents.${required.documentTypeId}`,
          message: `${required.documentType.name} wajib diunggah.`,
        });
      }
    }
  }

  if (errors.length > 0) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Data yang dikirim tidak valid.', { fields: errors });
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const participantNo = app.vacancy.formationCode
      ? buildParticipantNo(
          app.vacancy.formationCode,
          app.vacancy.educationLevel?.participantCode,
          app.vacancy.educationLevel?.code,
          app.vacancy.educationLevel?.sortOrder,
        )
      : app.participantNo;
    if (!participantNo) {
      throw new AppError(400, 'FORMATION_CODE_REQUIRED', 'Lowongan belum memiliki kode formasi.');
    }
    await tx.application.update({
      where: { id: app.id },
      data: { status: 'SUBMITTED', submittedAt: now, participantNo },
    });
    await tx.formSubmission.update({
      where: { applicationId: app.id },
      data: {
        answers: answers as Prisma.InputJsonValue,
        schemaSnapshot: app.formTemplateVersion.schema as Prisma.InputJsonValue,
        submittedAt: now,
      },
    });
    await addHistory(tx, app.id, app.status, 'SUBMITTED', userId, 'Lamaran diterima', true);
  });

  return toDetail(await getMine(userId, code));
}

export async function deleteApplicationById(applicationId: number) {
  const app = await prisma.application.findUnique({
    where: { id: applicationId },
    include: {
      documents: { select: { storagePath: true, extractedTextPath: true } },
    },
  });
  if (!app) throw new NotFoundError('Lamaran tidak ditemukan.');

  await prisma.application.delete({ where: { id: app.id } });
  for (const doc of app.documents) {
    await rm(resolve(env.UPLOAD_DIR, doc.storagePath), { force: true }).catch(() => undefined);
    if (doc.extractedTextPath) {
      await rm(resolve(env.UPLOAD_DIR, doc.extractedTextPath), { force: true }).catch(
        () => undefined,
      );
    }
  }
}

export async function deleteMyApplication(userId: number, code: string) {
  const app = await getMine(userId, code);
  if (app.status !== 'DRAFT') {
    throw new ConflictError(
      'APPLICATION_LOCKED',
      'Lamaran yang sudah dikirim tidak dapat dihapus. Tarik lamaran sebagai gantinya.',
    );
  }
  await deleteApplicationById(app.id);
}

export async function withdrawApplication(userId: number, code: string) {
  const app = await getMine(userId, code);
  if (['ACCEPTED', 'REJECTED', 'RESERVE', 'WITHDRAWN'].includes(app.status)) {
    throw new ConflictError('INVALID_TRANSITION', 'Lamaran ini tidak dapat ditarik.');
  }
  await prisma.$transaction(async (tx) => {
    await tx.application.update({ where: { id: app.id }, data: { status: 'WITHDRAWN' } });
    await addHistory(tx, app.id, app.status, 'WITHDRAWN', userId, 'Lamaran ditarik oleh pelamar', true);
  });
  return toDetail(await getMine(userId, code));
}

export async function trackApplication(code: string, email: string) {
  const app = await prisma.application.findFirst({
    where: { code },
    include: {
      user: { select: { email: true } },
      vacancy: { select: { title: true } },
      statusHistories: {
        where: { isPublic: true },
        orderBy: [{ createdAt: 'asc' }],
      },
    },
  });
  if (!app || app.user.email.toLowerCase() !== email) {
    throw new NotFoundError('Data lamaran tidak ditemukan.');
  }
  return {
    code: app.code,
    vacancy: { title: app.vacancy.title },
    status: app.status,
    timeline: app.statusHistories.map((item) => ({
      status: item.toStatus,
      at: item.createdAt,
      note: item.note,
    })),
  };
}
