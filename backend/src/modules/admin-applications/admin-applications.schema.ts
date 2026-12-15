import { z } from 'zod';

export const APPLICATION_STATUSES = [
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
] as const;

export const listUsersQuerySchema = z.object({
  scope: z.enum(['staff', 'applicant', 'all']).default('staff'),
  activeOnly: z.enum(['true', 'false']).optional(),
});

export const listApplicationsQuerySchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  vacancyId: z.coerce.number().int().positive().optional(),
  search: z.string().trim().max(100).optional(),
  sortBy: z
    .enum(['createdAt', 'submittedAt', 'status', 'code', 'applicantName', 'vacancyTitle'])
    .default('createdAt'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().positive().default(1),
  perPage: z.coerce.number().int().positive().max(100).default(20),
});

export const transitionApplicationSchema = z.object({
  toStatus: z.enum(APPLICATION_STATUSES),
  note: z.string().trim().max(1000).optional(),
  isPublic: z.boolean().default(false),
});

export const createApplicationNoteSchema = z.object({
  body: z.string().trim().min(1, 'Catatan wajib diisi.').max(2000),
  visibility: z.enum(['INTERNAL', 'PANEL']).default('INTERNAL'),
});

export const assignApplicationSchema = z.object({
  userId: z.number().int().positive('Pengguna wajib dipilih.'),
  role: z.enum(['REVIEWER', 'INTERVIEWER']),
});

export const reviewDocumentSchema = z.object({
  status: z.enum(['VERIFIED', 'REJECTED']),
  notes: z.string().trim().max(1000).optional(),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type ListApplicationsQuery = z.infer<typeof listApplicationsQuerySchema>;
export type TransitionApplicationInput = z.infer<typeof transitionApplicationSchema>;
export type CreateApplicationNoteInput = z.infer<typeof createApplicationNoteSchema>;
export type AssignApplicationInput = z.infer<typeof assignApplicationSchema>;
export type ReviewDocumentInput = z.infer<typeof reviewDocumentSchema>;
