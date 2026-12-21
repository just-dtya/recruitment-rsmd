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
  positionCode: z
    .string()
    .trim()
    .regex(/^\d{3}$/, 'Kode jabatan harus tepat 3 digit angka.'),
  name: z.string().trim().min(1, 'Nama wajib diisi.').max(150),
  workUnitId: z.number().int().positive('Unit kerja wajib dipilih.'),
});

export const createEducationLevelSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Kode wajib diisi.')
    .max(20)
    .transform((value) => value.toUpperCase()),
  participantCode: z
    .string()
    .trim()
    .regex(/^\d{1,3}$/, 'Kode angka nomor peserta harus 1–3 digit angka.')
    .nullable()
    .optional(),
  name: z.string().trim().min(1, 'Nama wajib diisi.').max(80),
  sortOrder: z.number().int().min(0).optional(),
});

export const formationCodeSettingSchema = z.object({
  hospitalCode: z
    .string()
    .trim()
    .min(1, 'Kode RSUD wajib diisi.')
    .max(20)
    .regex(/^[A-Za-z0-9]+$/, 'Kode RSUD hanya boleh huruf dan angka, tanpa spasi.')
    .transform((value) => value.toUpperCase()),
  nextSequence: z.number().int().min(1, 'Nomor urut berikutnya minimal 1.'),
});

export const createEmploymentTypeSchema = z.object({
  code: z.string().trim().min(1, 'Kode wajib diisi.').max(40),
  name: z.string().trim().min(1, 'Nama wajib diisi.').max(100),
  sortOrder: z.number().int().min(0).optional(),
});

export const updateWorkUnitSchema = createWorkUnitSchema.partial();
export const updatePositionSchema = createPositionSchema.partial();
export const updateEmploymentTypeSchema = createEmploymentTypeSchema.partial();
export const updateEducationLevelSchema = createEducationLevelSchema.partial();

export type CreateWorkUnitInput = z.infer<typeof createWorkUnitSchema>;
export type CreatePositionInput = z.infer<typeof createPositionSchema>;
export type CreateEducationLevelInput = z.infer<typeof createEducationLevelSchema>;
export type CreateEmploymentTypeInput = z.infer<typeof createEmploymentTypeSchema>;
export type FormationCodeSettingInput = z.infer<typeof formationCodeSettingSchema>;
export type UpdateWorkUnitInput = z.infer<typeof updateWorkUnitSchema>;
export type UpdatePositionInput = z.infer<typeof updatePositionSchema>;
export type UpdateEmploymentTypeInput = z.infer<typeof updateEmploymentTypeSchema>;
export type UpdateEducationLevelInput = z.infer<typeof updateEducationLevelSchema>;
