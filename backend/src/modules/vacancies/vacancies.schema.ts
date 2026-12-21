import { z } from 'zod';

const jsonRecord = z.record(z.string(), z.unknown());

const vacancyShape = {
  title: z.string().trim().min(3, 'Judul minimal 3 karakter.').max(180),
  positionId: z.number().int().positive('Jabatan wajib dipilih.'),
  educationLevelId: z.number().int().positive('Kualifikasi pendidikan tidak valid.').nullable().optional(),
  description: z.string().trim().min(10, 'Deskripsi minimal 10 karakter.').max(10_000),
  employmentType: z.string().trim().min(1, 'Jenis kepegawaian wajib diisi.').max(40),
  quota: z.number().int().positive('Kuota minimal 1.').max(100_000),
  location: z.string().trim().max(150).optional(),
  openedAt: z.coerce.date(),
  closedAt: z.coerce.date(),
  announcementAt: z.coerce.date().optional(),
  formTemplateVersionId: z.number().int().positive('Versi formulir tidak valid.').nullable().optional(),
  requirements: jsonRecord.optional(),
  scoringWeights: jsonRecord.optional(),
};

function refineDates<T extends { openedAt?: Date; closedAt?: Date; announcementAt?: Date }>(
  data: T,
  ctx: z.RefinementCtx,
) {
  if (data.openedAt && data.closedAt && data.closedAt <= data.openedAt) {
    ctx.addIssue({
      code: 'custom',
      message: 'Tanggal tutup harus setelah tanggal buka.',
      path: ['closedAt'],
    });
  }
  if (data.openedAt && data.announcementAt && data.announcementAt < data.openedAt) {
    ctx.addIssue({
      code: 'custom',
      message: 'Tanggal pengumuman tidak boleh sebelum tanggal buka.',
      path: ['announcementAt'],
    });
  }
}

export const vacancyCreateSchema = z.object(vacancyShape).superRefine(refineDates);

export const vacancyUpdateSchema = z
  .object({ ...vacancyShape, positionId: z.number().int().positive().optional() })
  .partial()
  .superRefine(refineDates);

export const vacancyStatusFilterSchema = z.object({
  status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED']).optional(),
});

export type VacancyCreateInput = z.infer<typeof vacancyCreateSchema>;
export type VacancyUpdateInput = z.infer<typeof vacancyUpdateSchema>;
