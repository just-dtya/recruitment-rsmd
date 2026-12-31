import { z } from 'zod';

export const createAnnouncementSchema = z.object({
  vacancyId: z.coerce.number().int().positive('Lowongan wajib dipilih.'),
  type: z.enum(['INVITATION', 'RESULT', 'GENERAL']),
  title: z.string().trim().min(3, 'Judul minimal 3 karakter.').max(200),
  body: z.string().trim().min(10, 'Isi pengumuman minimal 10 karakter.').max(20_000),
});

export const updateAnnouncementSchema = createAnnouncementSchema.partial();

export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;
export type UpdateAnnouncementInput = z.infer<typeof updateAnnouncementSchema>;
