import { z } from 'zod';

export const createExportSchema = z.object({
  type: z.enum(['APPLICATIONS', 'VACANCY_SUMMARY']),
  vacancyId: z.number().int().positive().optional(),
  status: z.string().max(30).optional(),
});

export const vacancyRecapQuerySchema = z.object({
  vacancyId: z.coerce.number().int().positive().optional(),
});

export type CreateExportInput = z.infer<typeof createExportSchema>;
