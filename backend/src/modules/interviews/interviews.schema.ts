import { z } from 'zod';

export const interviewCreateSchema = z
  .object({
    applicationId: z.number().int().positive('Lamaran wajib dipilih.'),
    scheduledAt: z.coerce.date(),
    durationMinutes: z.number().int().min(15).max(480).default(60),
    mode: z.enum(['onsite', 'online']),
    location: z.string().trim().max(200).optional(),
    meetingUrl: z.string().trim().url('URL pertemuan tidak valid.').max(500).optional(),
    panelistIds: z.array(z.number().int().positive()).max(10).default([]),
  })
  .refine((data) => data.mode !== 'online' || Boolean(data.meetingUrl), {
    message: 'URL pertemuan wajib diisi untuk wawancara daring.',
    path: ['meetingUrl'],
  })
  .refine((data) => data.mode !== 'onsite' || Boolean(data.location), {
    message: 'Lokasi wajib diisi untuk wawancara luring.',
    path: ['location'],
  });

export const interviewUpdateSchema = z
  .object({
    scheduledAt: z.coerce.date().optional(),
    durationMinutes: z.number().int().min(15).max(480).optional(),
    mode: z.enum(['onsite', 'online']).optional(),
    location: z.string().trim().max(200).nullable().optional(),
    meetingUrl: z.string().trim().url('URL pertemuan tidak valid.').max(500).nullable().optional(),
  })
  .refine((data) => data.mode !== 'online' || Boolean(data.meetingUrl), {
    message: 'URL pertemuan wajib diisi untuk wawancara daring.',
    path: ['meetingUrl'],
  });

export const interviewScoreSchema = z.object({
  rubric: z.record(z.string(), z.unknown()).optional(),
  totalScore: z.number().min(0).max(100),
  recommendation: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const interviewListQuerySchema = z.object({
  status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).optional(),
  vacancyId: z.coerce.number().int().positive().optional(),
});

export type InterviewCreateInput = z.infer<typeof interviewCreateSchema>;
export type InterviewUpdateInput = z.infer<typeof interviewUpdateSchema>;
export type InterviewScoreInput = z.infer<typeof interviewScoreSchema>;
