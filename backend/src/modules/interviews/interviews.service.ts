import { Prisma } from '@prisma/client';
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import type {
  InterviewCreateInput,
  InterviewScoreInput,
  InterviewUpdateInput,
} from './interviews.schema.js';

export interface StaffViewer {
  id: number;
  roles: string[];
}

function isPrivileged(viewer: StaffViewer): boolean {
  return viewer.roles.some((role) => ['admin', 'hrd', 'pimpinan'].includes(role));
}

const interviewInclude = {
  application: {
    include: {
      vacancy: { select: { id: true, title: true } },
      user: { select: { id: true, name: true, email: true } },
    },
  },
  panelists: { include: { user: { select: { id: true, name: true, email: true } } } },
  scores: {
    include: { panelist: { select: { id: true, name: true, email: true } } },
    orderBy: [{ submittedAt: 'desc' as const }],
  },
} satisfies Prisma.InterviewInclude;

type InterviewWithRelations = Prisma.InterviewGetPayload<{ include: typeof interviewInclude }>;

function serialize(interview: InterviewWithRelations) {
  const average =
    interview.scores.length > 0
      ? interview.scores.reduce((sum, score) => sum + Number(score.totalScore), 0) /
        interview.scores.length
      : null;
  return {
    id: interview.id,
    applicationId: interview.applicationId,
    applicationCode: interview.application.code,
    applicant: interview.application.user,
    vacancy: interview.application.vacancy,
    scheduledAt: interview.scheduledAt,
    durationMinutes: interview.durationMinutes,
    mode: interview.mode,
    location: interview.location,
    meetingUrl: interview.meetingUrl,
    status: interview.status,
    panelists: interview.panelists.map((panelist) => ({
      id: panelist.id,
      userId: panelist.userId,
      role: panelist.role,
      user: panelist.user,
    })),
    scores: interview.scores.map((score) => ({
      id: score.id,
      panelistId: score.panelistId,
      panelistName: score.panelist.name,
      rubric: score.rubric,
      totalScore: Number(score.totalScore),
      recommendation: score.recommendation,
      notes: score.notes,
      submittedAt: score.submittedAt,
    })),
    averageScore: average === null ? null : Math.round(average * 100) / 100,
    createdAt: interview.createdAt,
  };
}

export async function listInterviews(
  viewer: StaffViewer,
  query: { status?: string; vacancyId?: number },
) {
  const where: Prisma.InterviewWhereInput = {};
  if (query.status) where.status = query.status as never;
  if (query.vacancyId) where.application = { vacancyId: query.vacancyId };
  if (!isPrivileged(viewer)) {
    where.panelists = { some: { userId: viewer.id } };
  }
  const interviews = await prisma.interview.findMany({
    where,
    include: interviewInclude,
    orderBy: [{ scheduledAt: 'asc' }],
  });
  return interviews.map(serialize);
}

async function getInterviewRow(viewer: StaffViewer, id: number) {
  const interview = await prisma.interview.findUnique({ where: { id }, include: interviewInclude });
  if (!interview) throw new NotFoundError('Wawancara tidak ditemukan.');
  if (!isPrivileged(viewer)) {
    const isPanelist = interview.panelists.some((panelist) => panelist.userId === viewer.id);
    if (!isPanelist) throw new ForbiddenError('Anda tidak terdaftar sebagai panelis wawancara ini.');
  }
  return interview;
}

export async function getInterview(viewer: StaffViewer, id: number) {
  return serialize(await getInterviewRow(viewer, id));
}

export async function createInterview(viewer: StaffViewer, input: InterviewCreateInput) {
  const application = await prisma.application.findUnique({
    where: { id: input.applicationId },
    include: { vacancy: { select: { id: true } } },
  });
  if (!application) throw new NotFoundError('Lamaran tidak ditemukan.');
  if (!['HR_REVIEW', 'INTERVIEW'].includes(application.status)) {
    throw new ConflictError(
      'INTERVIEW_NOT_ALLOWED',
      'Wawancara hanya dapat dijadwalkan untuk lamaran pada tahap peninjauan HRD atau wawancara.',
    );
  }

  const panelistIds = [...new Set(input.panelistIds)];
  if (panelistIds.length > 0) {
    const found = await prisma.user.findMany({
      where: { id: { in: panelistIds }, deletedAt: null },
      select: { id: true },
    });
    if (found.length !== panelistIds.length) {
      throw new NotFoundError('Panelis tidak ditemukan.');
    }
  }

  const created = await prisma.$transaction(async (tx) => {
    const interview = await tx.interview.create({
      data: {
        applicationId: input.applicationId,
        scheduledAt: input.scheduledAt,
        durationMinutes: input.durationMinutes,
        mode: input.mode,
        location: input.location ?? null,
        meetingUrl: input.meetingUrl ?? null,
        createdBy: viewer.id,
      },
    });
    if (panelistIds.length > 0) {
      await tx.interviewPanelist.createMany({
        data: panelistIds.map((userId) => ({ interviewId: interview.id, userId, role: 'member' })),
      });
    }
    return interview;
  });

  return getInterview(viewer, created.id);
}

export async function updateInterview(viewer: StaffViewer, id: number, input: InterviewUpdateInput) {
  const interview = await getInterviewRow(viewer, id);
  if (interview.status !== 'SCHEDULED') {
    throw new ConflictError('INTERVIEW_LOCKED', 'Wawancara yang sudah selesai atau dibatalkan tidak dapat diubah.');
  }
  await prisma.interview.update({ where: { id }, data: input });
  return getInterview(viewer, id);
}

export async function transitionInterview(viewer: StaffViewer, id: number, action: 'cancel' | 'complete') {
  const interview = await getInterviewRow(viewer, id);
  const toStatus = action === 'cancel' ? 'CANCELLED' : 'COMPLETED';
  if (interview.status !== 'SCHEDULED') {
    throw new ConflictError(
      'INVALID_TRANSITION',
      `Wawancara berstatus ${interview.status} tidak dapat dilakukan aksi ini.`,
    );
  }
  await prisma.interview.update({ where: { id }, data: { status: toStatus } });
  return getInterview(viewer, id);
}

export async function upsertInterviewScore(
  viewer: StaffViewer,
  id: number,
  input: InterviewScoreInput,
) {
  const interview = await getInterviewRow(viewer, id);
  if (interview.status === 'CANCELLED') {
    throw new AppError(409, 'INTERVIEW_CANCELLED', 'Wawancara yang dibatalkan tidak dapat dinilai.');
  }
  const score = await prisma.interviewScore.upsert({
    where: { interviewId_panelistId: { interviewId: id, panelistId: viewer.id } },
    update: {
      rubric: (input.rubric ?? {}) as Prisma.InputJsonValue,
      totalScore: input.totalScore,
      recommendation: input.recommendation ?? null,
      notes: input.notes ?? null,
      submittedAt: new Date(),
    },
    create: {
      interviewId: id,
      panelistId: viewer.id,
      rubric: (input.rubric ?? {}) as Prisma.InputJsonValue,
      totalScore: input.totalScore,
      recommendation: input.recommendation ?? null,
      notes: input.notes ?? null,
    },
    include: { panelist: { select: { id: true, name: true } } },
  });
  return {
    id: score.id,
    totalScore: Number(score.totalScore),
    recommendation: score.recommendation,
    notes: score.notes,
    panelistName: score.panelist.name,
    submittedAt: score.submittedAt,
  };
}
