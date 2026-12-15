import { mkdir, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { ApplicationStatus } from '@prisma/client';
import { env } from '../../config/env.js';
import { AppError, NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import type { CreateExportInput } from './reports.schema.js';

export const STATUS_ORDER: ApplicationStatus[] = [
  'DRAFT',
  'SUBMITTED',
  'ADMINISTRATION',
  'HR_REVIEW',
  'INTERVIEW',
  'ANNOUNCEMENT',
  'ACCEPTED',
  'REJECTED',
  'RESERVE',
  'WITHDRAWN',
];

export interface FunnelRow {
  status: ApplicationStatus;
  count: number;
  percentOfTotal: number;
}

export function computeFunnel(counts: Partial<Record<ApplicationStatus, number>>): FunnelRow[] {
  const total = Object.values(counts).reduce((sum, value) => sum + (value ?? 0), 0);
  return STATUS_ORDER.map((status) => {
    const count = counts[status] ?? 0;
    return {
      status,
      count,
      percentOfTotal: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
    };
  });
}

function csvEscape(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export interface ApplicationExportRow {
  code: string;
  applicantName: string;
  applicantEmail: string;
  vacancyTitle: string;
  status: string;
  createdAt: Date;
  submittedAt: Date | null;
}

export function buildApplicationsCsv(rows: ApplicationExportRow[]): string {
  const header = 'Kode,Nama Pelamar,Email,Lowongan,Status,Tanggal Dibuat,Tanggal Terkirim';
  const lines = rows.map((row) =>
    [
      row.code,
      row.applicantName,
      row.applicantEmail,
      row.vacancyTitle,
      row.status,
      row.createdAt.toISOString(),
      row.submittedAt?.toISOString() ?? '',
    ]
      .map(csvEscape)
      .join(','),
  );
  return [header, ...lines].join('\n') + '\n';
}

export interface VacancySummaryRow {
  code: string;
  title: string;
  status: string;
  quota: number;
  applications: number;
  accepted: number;
  rejected: number;
  reserve: number;
}

export function buildVacancySummaryCsv(rows: VacancySummaryRow[]): string {
  const header = 'Kode,Lowongan,Status,Kuota,Total Lamaran,Diterima,Ditolak,Cadangan';
  const lines = rows.map((row) =>
    [row.code, row.title, row.status, row.quota, row.applications, row.accepted, row.rejected, row.reserve]
      .map(csvEscape)
      .join(','),
  );
  return [header, ...lines].join('\n') + '\n';
}

export async function getFunnel(vacancyId?: number) {
  const grouped = await prisma.application.groupBy({
    by: ['status'],
    where: vacancyId ? { vacancyId } : undefined,
    _count: { _all: true },
  });
  const counts = Object.fromEntries(
    grouped.map((row) => [row.status, row._count._all]),
  ) as Partial<Record<ApplicationStatus, number>>;
  return computeFunnel(counts);
}

export async function getSummary() {
  const [
    vacanciesTotal,
    vacanciesPublished,
    applicationsTotal,
    applicationsSubmitted,
    documentsPending,
    documentsVerified,
    interviewsScheduled,
    interviewsCompleted,
    objectionsPending,
  ] = await Promise.all([
    prisma.vacancy.count(),
    prisma.vacancy.count({ where: { status: 'PUBLISHED' } }),
    prisma.application.count(),
    prisma.application.count({ where: { submittedAt: { not: null } } }),
    prisma.applicationDocument.count({ where: { status: 'PENDING' } }),
    prisma.applicationDocument.count({ where: { status: 'VERIFIED' } }),
    prisma.interview.count({ where: { status: 'SCHEDULED' } }),
    prisma.interview.count({ where: { status: 'COMPLETED' } }),
    prisma.objection.count({ where: { status: { in: ['SUBMITTED', 'IN_REVIEW'] } } }),
  ]);

  return {
    vacanciesTotal,
    vacanciesPublished,
    applicationsTotal,
    applicationsSubmitted,
    documentsPending,
    documentsVerified,
    interviewsScheduled,
    interviewsCompleted,
    objectionsPending,
  };
}

export async function getVacancyRecap(vacancyId: number) {
  const vacancy = await prisma.vacancy.findUnique({ where: { id: vacancyId } });
  if (!vacancy) throw new NotFoundError('Lowongan tidak ditemukan.');

  const [funnel, interviewsTotal, interviewsCompleted, scoreAgg, objectionsCount] =
    await Promise.all([
      getFunnel(vacancyId),
      prisma.interview.count({ where: { application: { vacancyId } } }),
      prisma.interview.count({ where: { application: { vacancyId }, status: 'COMPLETED' } }),
      prisma.interviewScore.aggregate({
        where: { interview: { application: { vacancyId } } },
        _avg: { totalScore: true },
      }),
      prisma.objection.count({ where: { application: { vacancyId } } }),
    ]);

  return {
    vacancy: {
      id: vacancy.id,
      code: vacancy.code,
      title: vacancy.title,
      status: vacancy.status,
      quota: vacancy.quota,
    },
    funnel,
    interviewsTotal,
    interviewsCompleted,
    averageInterviewScore: scoreAgg._avg.totalScore
      ? Math.round(Number(scoreAgg._avg.totalScore) * 100) / 100
      : null,
    objectionsCount,
  };
}

async function generateApplicationsCsv(input: CreateExportInput): Promise<string> {
  const rows = await prisma.application.findMany({
    where: {
      ...(input.vacancyId ? { vacancyId: input.vacancyId } : {}),
      ...(input.status ? { status: input.status as never } : {}),
    },
    include: {
      user: { select: { name: true, email: true } },
      vacancy: { select: { title: true } },
    },
    orderBy: [{ createdAt: 'desc' }],
    take: 10_000,
  });
  return buildApplicationsCsv(
    rows.map((row) => ({
      code: row.code,
      applicantName: row.user.name,
      applicantEmail: row.user.email,
      vacancyTitle: row.vacancy.title,
      status: row.status,
      createdAt: row.createdAt,
      submittedAt: row.submittedAt,
    })),
  );
}

async function generateVacancySummaryCsv(input: CreateExportInput): Promise<string> {
  const vacancies = await prisma.vacancy.findMany({
    where: input.vacancyId ? { id: input.vacancyId } : undefined,
    orderBy: [{ createdAt: 'desc' }],
  });
  const rows: VacancySummaryRow[] = [];
  for (const vacancy of vacancies) {
    const grouped = await prisma.application.groupBy({
      by: ['status'],
      where: { vacancyId: vacancy.id },
      _count: { _all: true },
    });
    const byStatus = Object.fromEntries(grouped.map((g) => [g.status, g._count._all])) as Partial<
      Record<ApplicationStatus, number>
    >;
    rows.push({
      code: vacancy.code,
      title: vacancy.title,
      status: vacancy.status,
      quota: vacancy.quota,
      applications: Object.values(byStatus).reduce((a, b) => a + (b ?? 0), 0),
      accepted: byStatus.ACCEPTED ?? 0,
      rejected: byStatus.REJECTED ?? 0,
      reserve: byStatus.RESERVE ?? 0,
    });
  }
  return buildVacancySummaryCsv(rows);
}

export async function createExport(requestedBy: number, input: CreateExportInput) {
  const record = await prisma.reportExport.create({
    data: {
      type: input.type,
      filters: { vacancyId: input.vacancyId ?? null, status: input.status ?? null, format: 'csv' },
      status: 'QUEUED',
      requestedBy,
    },
  });

  try {
    const csv =
      input.type === 'APPLICATIONS'
        ? await generateApplicationsCsv(input)
        : await generateVacancySummaryCsv(input);
    const fileName = `export-${record.id}-${randomUUID()}.csv`;
    const dir = resolve(env.UPLOAD_DIR, 'exports');
    await mkdir(dir, { recursive: true });
    await writeFile(resolve(dir, fileName), csv, 'utf8');

    return prisma.reportExport.update({
      where: { id: record.id },
      data: { status: 'DONE', filePath: fileName, completedAt: new Date() },
    });
  } catch {
    await prisma.reportExport.update({
      where: { id: record.id },
      data: { status: 'FAILED' },
    });
    throw new AppError(500, 'EXPORT_FAILED', 'Ekspor gagal dibuat. Coba lagi nanti.');
  }
}

export async function listExports() {
  return prisma.reportExport.findMany({
    orderBy: [{ createdAt: 'desc' }],
    take: 100,
  });
}

export async function getExportFile(id: number) {
  const record = await prisma.reportExport.findUnique({ where: { id } });
  if (!record) throw new NotFoundError('Ekspor tidak ditemukan.');
  if (record.status !== 'DONE' || !record.filePath) {
    throw new AppError(409, 'EXPORT_NOT_READY', 'Ekspor belum selesai dibuat.');
  }
  const fileName = basename(record.filePath);
  return {
    record,
    absolutePath: resolve(env.UPLOAD_DIR, 'exports', fileName),
    fileName,
  };
}
