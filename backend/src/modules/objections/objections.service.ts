import { AppError, ConflictError, NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import type { CreateObjectionInput, DecideObjectionInput } from './objections.schema.js';

export const OBJECTION_WINDOW_DAYS = 7;

export function computeObjectionDeadline(base: Date): Date {
  const deadline = new Date(base);
  deadline.setDate(deadline.getDate() + OBJECTION_WINDOW_DAYS);
  return deadline;
}

const DECIDED_STATUSES = ['ACCEPTED', 'REJECTED', 'RESERVE'];

export async function createObjection(userId: number, code: string, input: CreateObjectionInput) {
  const app = await prisma.application.findFirst({
    where: { code, userId },
    include: { vacancy: { select: { announcementAt: true } } },
  });
  if (!app) throw new NotFoundError('Lamaran tidak ditemukan.');

  if (!app.decision || !DECIDED_STATUSES.includes(app.status)) {
    throw new ConflictError('OBJECTION_NOT_ALLOWED', 'Sanggah hanya dapat diajukan setelah keputusan diumumkan.');
  }

  const baseDate = app.vacancy.announcementAt ?? app.decidedAt ?? new Date();
  const deadlineAt = computeObjectionDeadline(baseDate);
  if (new Date() > deadlineAt) {
    throw new AppError(422, 'OBJECTION_CLOSED', 'Masa sanggah untuk lamaran ini telah berakhir.');
  }

  const existing = await prisma.objection.findFirst({
    where: { applicationId: app.id, status: { in: ['SUBMITTED', 'IN_REVIEW'] } },
  });
  if (existing) {
    throw new ConflictError('OBJECTION_EXISTS', 'Anda sudah memiliki sanggah yang sedang diproses.');
  }

  return prisma.objection.create({
    data: { applicationId: app.id, reason: input.reason, deadlineAt },
  });
}

export async function listMyObjections(userId: number, code: string) {
  const app = await prisma.application.findFirst({ where: { code, userId }, select: { id: true } });
  if (!app) throw new NotFoundError('Lamaran tidak ditemukan.');
  return prisma.objection.findMany({
    where: { applicationId: app.id },
    orderBy: [{ createdAt: 'desc' }],
  });
}

export async function listAdminObjections(status?: string) {
  return prisma.objection.findMany({
    where: status ? { status: status as never } : undefined,
    include: {
      application: {
        include: {
          user: { select: { id: true, name: true, email: true } },
          vacancy: { select: { id: true, title: true } },
        },
      },
    },
    orderBy: [{ createdAt: 'desc' }],
  });
}

export async function decideObjection(viewerId: number, id: number, input: DecideObjectionInput) {
  const objection = await prisma.objection.findUnique({ where: { id } });
  if (!objection) throw new NotFoundError('Sanggah tidak ditemukan.');
  if (!['SUBMITTED', 'IN_REVIEW'].includes(objection.status)) {
    throw new ConflictError('OBJECTION_LOCKED', 'Sanggah ini sudah diputuskan.');
  }
  return prisma.objection.update({
    where: { id },
    data: {
      status: input.status,
      decisionNote: input.decisionNote ?? null,
      reviewedBy: viewerId,
      reviewedAt: new Date(),
    },
  });
}
