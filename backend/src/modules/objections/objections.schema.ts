import { z } from 'zod';

export const createObjectionSchema = z.object({
  reason: z.string().trim().min(10, 'Alasan sanggah minimal 10 karakter.').max(2000),
});

export const decideObjectionSchema = z.object({
  status: z.enum(['ACCEPTED', 'REJECTED']),
  decisionNote: z.string().trim().max(2000).optional(),
});

export const objectionListQuerySchema = z.object({
  status: z.enum(['SUBMITTED', 'IN_REVIEW', 'ACCEPTED', 'REJECTED']).optional(),
});

export type CreateObjectionInput = z.infer<typeof createObjectionSchema>;
export type DecideObjectionInput = z.infer<typeof decideObjectionSchema>;
