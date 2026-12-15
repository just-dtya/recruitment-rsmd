import { z } from 'zod';

export const createApplicationSchema = z.object({
  vacancyId: z.number().int().positive('Lowongan wajib dipilih.'),
});

export const saveDraftSchema = z.object({
  answers: z.record(z.string(), z.unknown()),
});

export const submitApplicationSchema = z.object({
  confirm: z.literal(true, { message: 'Konfirmasi pengiriman wajib diberikan.' }),
});

export const trackingSchema = z.object({
  code: z.string().trim().min(1, 'Kode lamaran wajib diisi.').max(30),
  email: z.email('Format email tidak valid.').max(190).transform((value) => value.toLowerCase()),
});

export const uploadDocumentSchema = z.object({
  documentTypeId: z.coerce.number().int().positive('Jenis dokumen wajib dipilih.'),
  fieldKey: z.string().trim().max(80).optional(),
});

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;
export type SaveDraftInput = z.infer<typeof saveDraftSchema>;
export type TrackingInput = z.infer<typeof trackingSchema>;
