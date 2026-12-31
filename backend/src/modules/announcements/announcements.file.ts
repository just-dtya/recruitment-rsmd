import { fileTypeFromBuffer } from 'file-type';
import { AppError } from '../../lib/errors.js';

export const MAX_ANNOUNCEMENT_PDF_BYTES = 5 * 1024 * 1024;

export async function validateAnnouncementPdf(buffer: Buffer): Promise<void> {
  if (buffer.length === 0) {
    throw new AppError(400, 'FILE_REQUIRED', 'Lampiran PDF wajib dipilih.');
  }
  if (buffer.length > MAX_ANNOUNCEMENT_PDF_BYTES) {
    throw new AppError(
      400,
      'FILE_TOO_LARGE',
      'Ukuran lampiran PDF melebihi batas maksimal 5 MB.',
    );
  }
  const detected = await fileTypeFromBuffer(buffer).catch(() => undefined);
  if (detected?.mime !== 'application/pdf') {
    throw new AppError(400, 'FILE_TYPE_NOT_ALLOWED', 'Lampiran harus berupa berkas PDF.');
  }
}
