import { z } from 'zod';

export const createWorkUnitSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Kode wajib diisi.')
    .max(30)
    .transform((value) => value.toUpperCase()),
  name: z.string().trim().min(1, 'Nama wajib diisi.').max(150),
  parentId: z.number().int().positive().optional(),
});

export const createPositionSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Kode wajib diisi.')
    .max(30)
    .transform((value) => value.toUpperCase()),
  name: z.string().trim().min(1, 'Nama wajib diisi.').max(150),
  workUnitId: z.number().int().positive('Unit kerja wajib dipilih.'),
});

export const createEmploymentTypeSchema = z.object({
  code: z.string().trim().min(1, 'Kode wajib diisi.').max(40),
  name: z.string().trim().min(1, 'Nama wajib diisi.').max(100),
  sortOrder: z.number().int().min(0).optional(),
});

export const updateWorkUnitSchema = createWorkUnitSchema.partial();
export const updatePositionSchema = createPositionSchema.partial();
export const updateEmploymentTypeSchema = createEmploymentTypeSchema.partial();

export type CreateWorkUnitInput = z.infer<typeof createWorkUnitSchema>;
export type CreatePositionInput = z.infer<typeof createPositionSchema>;
export type CreateEmploymentTypeInput = z.infer<typeof createEmploymentTypeSchema>;
export type UpdateWorkUnitInput = z.infer<typeof updateWorkUnitSchema>;
export type UpdatePositionInput = z.infer<typeof updatePositionSchema>;
export type UpdateEmploymentTypeInput = z.infer<typeof updateEmploymentTypeSchema>;
