import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(10, 'Kata sandi minimal 10 karakter.')
  .max(128, 'Kata sandi maksimal 128 karakter.')
  .regex(/[A-Za-z]/, 'Kata sandi harus mengandung huruf.')
  .regex(/[0-9]/, 'Kata sandi harus mengandung angka.');

export const registerSchema = z.object({
  name: z.string().trim().min(3, 'Nama minimal 3 karakter.').max(150, 'Nama maksimal 150 karakter.'),
  email: z.email('Format email tidak valid.').max(190).transform((value) => value.toLowerCase()),
  password: passwordSchema,
  phone: z.string().trim().max(30).optional(),
  consent: z.boolean().refine((value) => value, 'Persetujuan privasi wajib diberikan.'),
});

export const loginSchema = z.object({
  email: z.email('Format email tidak valid.').max(190).transform((value) => value.toLowerCase()),
  password: z.string().min(1, 'Kata sandi wajib diisi.').max(128),
});

export const twoFactorCodeSchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'Kode 2FA harus 6 digit.'),
});

export const twoFactorDisableSchema = z.object({
  password: z.string().min(1, 'Kata sandi wajib diisi.').max(128),
  code: z.string().regex(/^\d{6}$/, 'Kode 2FA harus 6 digit.'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
