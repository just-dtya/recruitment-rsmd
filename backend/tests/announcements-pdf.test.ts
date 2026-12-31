import { describe, expect, it } from 'vitest';
import {
  MAX_ANNOUNCEMENT_PDF_BYTES,
  validateAnnouncementPdf,
} from '../src/modules/announcements/announcements.file.js';
import { createAnnouncementSchema } from '../src/modules/announcements/announcements.schema.js';

const minimalPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');

describe('lampiran PDF pengumuman', () => {
  it('menerima buffer PDF yang valid', async () => {
    await expect(validateAnnouncementPdf(minimalPdf)).resolves.toBeUndefined();
  });

  it('menolak buffer yang bukan PDF', async () => {
    await expect(validateAnnouncementPdf(Buffer.from('bukan pdf'))).rejects.toMatchObject({
      statusCode: 400,
      code: 'FILE_TYPE_NOT_ALLOWED',
    });
  });

  it('menolak lampiran kosong dan melebihi 5 MB', async () => {
    await expect(validateAnnouncementPdf(Buffer.alloc(0))).rejects.toMatchObject({
      code: 'FILE_REQUIRED',
    });
    await expect(
      validateAnnouncementPdf(Buffer.alloc(MAX_ANNOUNCEMENT_PDF_BYTES + 1)),
    ).rejects.toMatchObject({ code: 'FILE_TOO_LARGE' });
  });

  it('mengubah vacancyId string dari multipart menjadi angka', () => {
    const parsed = createAnnouncementSchema.parse({
      vacancyId: '12',
      type: 'RESULT',
      title: 'Pengumuman hasil seleksi',
      body: 'Isi pengumuman hasil seleksi administrasi.',
    });
    expect(parsed.vacancyId).toBe(12);
  });
});
