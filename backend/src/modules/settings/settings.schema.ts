import { z } from 'zod';
import { passwordSchema } from '../auth/auth.schema.js';

export const upsertSettingSchema = z.object({
  key: z
    .string()
    .trim()
    .regex(/^[a-z][a-z0-9_.]*$/, 'Kunci hanya boleh huruf kecil, angka, titik, dan garis bawah.')
    .max(80),
  value: z.unknown(),
});

export const ROLE_NAMES = ['admin', 'hrd', 'interviewer', 'pimpinan', 'applicant'] as const;

const STAFF_ONLY_MESSAGE = 'Peran pelamar tidak dapat dipakai dari Pengaturan. Pelamar mendaftar sendiri.';

export const createManagedUserSchema = z
  .object({
    name: z.string().trim().min(3, 'Nama minimal 3 karakter.').max(150),
    email: z.email('Format email tidak valid.').max(190).transform((value) => value.toLowerCase()),
    password: passwordSchema,
    roles: z.array(z.enum(ROLE_NAMES)).min(1, 'Pilih minimal satu peran.').default(['hrd']),
  })
  .refine((data) => !data.roles.includes('applicant'), {
    message: STAFF_ONLY_MESSAGE,
    path: ['roles'],
  });

export const updateManagedUserSchema = z
  .object({
    name: z.string().trim().min(3).max(150).optional(),
    isActive: z.boolean().optional(),
    roles: z.array(z.enum(ROLE_NAMES)).min(1).optional(),
  })
  .refine((data) => !data.roles?.includes('applicant'), {
    message: STAFF_ONLY_MESSAGE,
    path: ['roles'],
  });

export const changeManagedUserPasswordSchema = z.object({
  password: passwordSchema,
});

export type CreateManagedUserInput = z.infer<typeof createManagedUserSchema>;
export type UpdateManagedUserInput = z.infer<typeof updateManagedUserSchema>;
export type ChangeManagedUserPasswordInput = z.infer<typeof changeManagedUserPasswordSchema>;
