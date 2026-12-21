import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Prisma, type ApplicationStatus } from '@prisma/client';
import { env } from '../../config/env.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import type { FormSchema } from '../forms/forms.schema.js';
import type {
  AssignApplicationInput,
  CreateApplicationNoteInput,
  ListApplicationsQuery,
  ReviewDocumentInput,
  TransitionApplicationInput,
} from './admin-applications.schema.js';

export const ALLOWED_TRANSITIONS: Partial<Record<ApplicationStatus, ApplicationStatus[]>> = {
  SUBMITTED: ['ADMINISTRATION'],
  ADMINISTRATION: ['HR_REVIEW'],
  HR_REVIEW: ['INTERVIEW', 'REJECTED', 'RESERVE'],
  INTERVIEW: ['ANNOUNCEMENT', 'REJECTED', 'RESERVE'],
  ANNOUNCEMENT: ['ACCEPTED', 'REJECTED', 'RESERVE'],
};

export function allowedNextStatuses(status: ApplicationStatus): ApplicationStatus[] {
  return ALLOWED_TRANSITIONS[status] ?? [];
}

export interface StaffViewer {
  id: number;
  roles: string[];
}

function isPrivilegedReader(viewer: StaffViewer): boolean {
  return viewer.roles.some((role) => ['admin', 'hrd', 'pimpinan'].includes(role));
}

const staffDetailInclude = {
  vacancy: { include: { position: true, workUnit: true, educationLevel: true } },
  user: { select: { id: true, name: true, email: true } },
  formTemplateVersion: { include: { formTemplate: true } },
  submission: true,
  documents: {
    include: { documentType: true },
    orderBy: [{ createdAt: 'asc' as const }],
  },
  statusHistories: { orderBy: [{ createdAt: 'asc' as const }] },
  notes: {
    include: { author: { select: { id: true, name: true, email: true } } },
    orderBy: [{ createdAt: 'desc' as const }],
  },
  assignments: {
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: [{ assignedAt: 'desc' as const }],
  },
} satisfies Prisma.ApplicationInclude;

type StaffApplication = Prisma.ApplicationGetPayload<{ include: typeof staffDetailInclude }>;

function serializeStaffDetail(app: StaffApplication) {
  return {
    id: app.id,
    code: app.code,
    status: app.status,
    participantNo: app.participantNo,
    decision: app.decision,
    decidedAt: app.decidedAt,
    submittedAt: app.submittedAt,
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
    applicant: app.user,
    vacancy: {
      id: app.vacancy.id,
      title: app.vacancy.title,
      slug: app.vacancy.slug,
      code: app.vacancy.code,
      formationCode: app.vacancy.formationCode,
      educationLevel: app.vacancy.educationLevel
        ? { id: app.vacancy.educationLevel.id, code: app.vacancy.educationLevel.code, name: app.vacancy.educationLevel.name }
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
    documents: app.documents.map((doc) => ({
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
      notes: doc.notes,
      reviewedAt: doc.reviewedAt,
      createdAt: doc.createdAt,
    })),
    timeline: app.statusHistories.map((item) => ({
      status: item.toStatus,
      note: item.note,
      isPublic: item.isPublic,
      at: item.createdAt,
    })),
    notes: app.notes.map((note) => ({
      id: note.id,
      body: note.body,
      visibility: note.visibility,
      createdAt: note.createdAt,
      author: note.author,
    })),
    assignments: app.assignments.map((assignment) => ({
      id: assignment.id,
      userId: assignment.userId,
      userName: assignment.user.name,
      userEmail: assignment.user.email,
      role: assignment.role,
      assignedAt: assignment.assignedAt,
    })),
  };
}

export async function listStaffApplications(viewer: StaffViewer, query: ListApplicationsQuery) {
  const where: Prisma.ApplicationWhereInput = {};
  if (query.status) where.status = query.status;
  if (query.vacancyId) where.vacancyId = query.vacancyId;
  if (!isPrivilegedReader(viewer)) {
    where.assignments = { some: { userId: viewer.id } };
  }
  if (query.search) {
    const search = query.search;
    where.OR = [
      { code: { contains: search, mode: 'insensitive' } },
      { user: { name: { contains: search, mode: 'insensitive' } } },
      { user: { email: { contains: search, mode: 'insensitive' } } },
    ];
  }

  const sortOrderBy: Record<string, Prisma.ApplicationOrderByWithRelationInput> = {
    createdAt: { createdAt: query.sortDir },
    submittedAt: { submittedAt: query.sortDir },
    status: { status: query.sortDir },
    code: { code: query.sortDir },
    applicantName: { user: { name: query.sortDir } },
    vacancyTitle: { vacancy: { title: query.sortDir } },
  };

  const [total, items] = await Promise.all([
    prisma.application.count({ where }),
    prisma.application.findMany({
      where,
      include: {
        vacancy: { select: { id: true, title: true } },
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: [sortOrderBy[query.sortBy] ?? { createdAt: 'desc' }, { updatedAt: 'desc' }],
      skip: (query.page - 1) * query.perPage,
      take: query.perPage,
    }),
  ]);

  return {
    items: items.map((app) => ({
      id: app.id,
      code: app.code,
      participantNo: app.participantNo,
      status: app.status,
      submittedAt: app.submittedAt,
      createdAt: app.createdAt,
      updatedAt: app.updatedAt,
      vacancy: app.vacancy,
      applicant: app.user,
    })),
    total,
    page: query.page,
    perPage: query.perPage,
  };
}

async function getStaffApplication(viewer: StaffViewer, id: number) {
  const app = await prisma.application.findUnique({ where: { id }, include: staffDetailInclude });
  if (!app) throw new NotFoundError('Lamaran tidak ditemukan.');
  if (!isPrivilegedReader(viewer)) {
    const assigned = app.assignments.some((assignment) => assignment.userId === viewer.id);
    if (!assigned) {
      throw new ForbiddenError('Anda tidak ditugaskan pada lamaran ini.');
    }
  }
  return app;
}

export async function getStaffApplicationDetail(viewer: StaffViewer, id: number) {
  return serializeStaffDetail(await getStaffApplication(viewer, id));
}

export async function transitionApplication(
  viewer: StaffViewer,
  id: number,
  input: TransitionApplicationInput,
) {
  const app = await prisma.application.findUnique({ where: { id } });
  if (!app) throw new NotFoundError('Lamaran tidak ditemukan.');

  if (!allowedNextStatuses(app.status).includes(input.toStatus)) {
    throw new ConflictError(
      'INVALID_TRANSITION',
      `Lamaran berstatus ${app.status} tidak dapat dilanjutkan ke ${input.toStatus}.`,
    );
  }

  const isDecision = ['ACCEPTED', 'REJECTED', 'RESERVE'].includes(input.toStatus);
  await prisma.$transaction(async (tx) => {
    await tx.application.update({
      where: { id },
      data: {
        status: input.toStatus,
        ...(isDecision
          ? { decidedAt: new Date(), decision: input.toStatus as never }
          : {}),
      },
    });
    await tx.applicationStatusHistory.create({
      data: {
        applicationId: id,
        fromStatus: app.status,
        toStatus: input.toStatus,
        actorId: viewer.id,
        note: input.note ?? null,
        isPublic: input.isPublic,
      },
    });
  });

  return getStaffApplicationDetail(viewer, id);
}

export async function addApplicationNote(
  viewer: StaffViewer,
  id: number,
  input: CreateApplicationNoteInput,
) {
  const app = await prisma.application.findUnique({ where: { id }, select: { id: true } });
  if (!app) throw new NotFoundError('Lamaran tidak ditemukan.');
  return prisma.applicationNote.create({
    data: { applicationId: id, authorId: viewer.id, body: input.body, visibility: input.visibility },
    include: { author: { select: { id: true, name: true, email: true } } },
  });
}

export async function assignApplication(
  viewer: StaffViewer,
  id: number,
  input: AssignApplicationInput,
) {
  const app = await prisma.application.findUnique({ where: { id }, select: { id: true } });
  if (!app) throw new NotFoundError('Lamaran tidak ditemukan.');
  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user || user.deletedAt) throw new NotFoundError('Pengguna tidak ditemukan.');

  try {
    return prisma.applicationAssignment.create({
      data: { applicationId: id, userId: input.userId, role: input.role, assignedBy: viewer.id },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictError('ALREADY_ASSIGNED', 'Pengguna sudah ditugaskan dengan peran ini.');
    }
    throw error;
  }
}

export async function removeAssignment(id: number, assignmentId: number) {
  const assignment = await prisma.applicationAssignment.findFirst({
    where: { id: assignmentId, applicationId: id },
  });
  if (!assignment) throw new NotFoundError('Penugasan tidak ditemukan.');
  await prisma.applicationAssignment.delete({ where: { id: assignmentId } });
}

export async function reviewApplicationDocument(
  viewer: StaffViewer,
  applicationId: number,
  documentId: number,
  input: ReviewDocumentInput,
) {
  const doc = await prisma.applicationDocument.findFirst({
    where: { id: documentId, applicationId },
  });
  if (!doc) throw new NotFoundError('Berkas tidak ditemukan.');
  return prisma.applicationDocument.update({
    where: { id: documentId },
    data: {
      status: input.status,
      notes: input.notes ?? null,
      reviewedBy: viewer.id,
      reviewedAt: new Date(),
    },
    include: { documentType: true },
  });
}

export async function deleteStaffDocument(applicationId: number, documentId: number) {
  const doc = await prisma.applicationDocument.findFirst({
    where: { id: documentId, applicationId },
  });
  if (!doc) throw new NotFoundError('Berkas tidak ditemukan.');
  await prisma.applicationDocument.delete({ where: { id: doc.id } });
  await rm(resolve(env.UPLOAD_DIR, doc.storagePath), { force: true }).catch(() => undefined);
  if (doc.extractedTextPath) {
    await rm(resolve(env.UPLOAD_DIR, doc.extractedTextPath), { force: true }).catch(
      () => undefined,
    );
  }
}

export async function deleteStaffApplication(id: number) {
  const { deleteApplicationById } = await import('../applications/applications.service.js');
  await deleteApplicationById(id);
}

export async function getStaffDocumentContext(applicationId: number, documentId: number) {
  const doc = await prisma.applicationDocument.findFirst({
    where: { id: documentId, applicationId },
    include: { application: { select: { code: true } } },
  });
  if (!doc) throw new NotFoundError('Berkas tidak ditemukan.');
  return doc;
}

export async function listStaffUsers(
  scope: 'staff' | 'applicant' | 'all' = 'staff',
  activeOnly = false,
) {
  const scopeWhere =
    scope === 'all'
      ? {}
      : scope === 'staff'
        ? { roles: { some: { role: { name: { not: 'applicant' } } } } }
        : {
            AND: [
              { roles: { some: { role: { name: 'applicant' } } } },
              { roles: { none: { role: { name: { not: 'applicant' } } } } },
            ],
          };
  const users = await prisma.user.findMany({
    where: { deletedAt: null, ...(activeOnly ? { isActive: true } : {}), ...scopeWhere },
    include: { roles: { include: { role: true } } },
    orderBy: [{ name: 'asc' }],
  });
  return users.map((user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    isActive: user.isActive,
    roles: user.roles.map((entry) => entry.role.name),
  }));
}

export function assertCanAssign(roles: string[]): boolean {
  return roles.some((role) => ['admin', 'hrd'].includes(role));
}

export { AppError };
