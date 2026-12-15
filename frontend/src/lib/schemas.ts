import { z } from 'zod'

export const passwordSchema = z
  .string()
  .min(10, 'Kata sandi minimal 10 karakter.')
  .max(128, 'Kata sandi maksimal 128 karakter.')
  .regex(/[A-Za-z]/, 'Kata sandi harus mengandung huruf.')
  .regex(/[0-9]/, 'Kata sandi harus mengandung angka.')

export const loginFormSchema = z.object({
  email: z.email('Format email tidak valid.'),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
})

export const registerFormSchema = z
  .object({
    name: z.string().trim().min(3, 'Nama minimal 3 karakter.').max(150, 'Nama maksimal 150 karakter.'),
    email: z.email('Format email tidak valid.'),
    phone: z.string().trim().max(30, 'Nomor telepon maksimal 30 karakter.').optional(),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Konfirmasi kata sandi wajib diisi.'),
    consent: z.boolean().refine((value) => value, 'Persetujuan privasi wajib diberikan.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi kata sandi tidak sama.',
  })

export type LoginForm = z.infer<typeof loginFormSchema>
export type RegisterForm = z.infer<typeof registerFormSchema>
