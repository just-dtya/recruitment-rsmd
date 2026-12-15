import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Router } from 'express';
import multer, { MulterError } from 'multer';
import { env } from '../../config/env.js';
import { requireCsrf } from '../../lib/csrf.js';
import { AppError } from '../../lib/errors.js';
import { sendData } from '../../lib/http.js';
import { createDocumentToken, verifyDocumentToken } from '../../lib/signedUrl.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import {
  createApplicationSchema,
  saveDraftSchema,
  submitApplicationSchema,
  trackingSchema,
  uploadDocumentSchema,
} from './applications.schema.js';
import {
  createApplication,
  deleteDocument,
  getDocumentFile,
  getMyApplication,
  listMyApplications,
  saveDraft,
  submitApplication,
  trackApplication,
  uploadDocument,
  deleteMyApplication,
  withdrawApplication,
  MAX_UPLOAD_BYTES,
} from './applications.service.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
});

export const applicantRouter = Router();

applicantRouter.use(requireAuth, requireRole('applicant'), requireCsrf);

applicantRouter.post('/', async (req, res) => {
  const input = createApplicationSchema.parse(req.body);
  sendData(res, await createApplication(req.user!.id, input.vacancyId), 201);
});

applicantRouter.get('/', async (req, res) => {
  sendData(res, await listMyApplications(req.user!.id));
});

applicantRouter.get('/:code', async (req, res) => {
  sendData(res, await getMyApplication(req.user!.id, req.params.code));
});

applicantRouter.patch('/:code/draft', async (req, res) => {
  const input = saveDraftSchema.parse(req.body);
  sendData(res, await saveDraft(req.user!.id, req.params.code, input.answers));
});

applicantRouter.post('/:code/documents', (req, res, next) => {
  upload.single('file')(req, res, (error) => {
    if (error instanceof MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return next(new AppError(400, 'FILE_TOO_LARGE', 'Ukuran berkas melebihi batas maksimal 1 MB.'));
    }
    if (error) return next(new AppError(400, 'FILE_INVALID', 'Berkas tidak valid.'));
    return next();
  });
}, async (req, res) => {
  if (!req.file) {
    throw new AppError(400, 'FILE_REQUIRED', 'Berkas wajib diunggah.');
  }
  const input = uploadDocumentSchema.parse(req.body);
  const document = await uploadDocument(req.user!.id, req.params.code, {
    documentTypeId: input.documentTypeId,
    fieldKey: input.fieldKey,
    buffer: req.file.buffer,
    originalName: req.file.originalname,
  });
  sendData(res, document, 201);
});

applicantRouter.delete('/:code/documents/:documentId', async (req, res) => {
  await deleteDocument(req.user!.id, req.params.code, Number(req.params.documentId));
  res.status(204).end();
});

applicantRouter.get('/:code/documents/:documentId/url', async (req, res) => {
  const doc = await getDocumentFile(req.user!.id, req.params.code, Number(req.params.documentId));
  const { token, expiresAt } = createDocumentToken(doc.id);
  const base = env.API_URL.replace(/\/$/, '');
  sendData(res, {
    url: `${base}/api/v1/applications/${req.params.code}/documents/${doc.id}/download?token=${token}`,
    expiresAt,
  });
});

applicantRouter.post('/:code/submit', async (req, res) => {
  submitApplicationSchema.parse(req.body ?? {});
  sendData(res, await submitApplication(req.user!.id, req.params.code));
});

applicantRouter.post('/:code/withdraw', async (req, res) => {
  sendData(res, await withdrawApplication(req.user!.id, req.params.code));
});

applicantRouter.delete('/:code', async (req, res) => {
  await deleteMyApplication(req.user!.id, req.params.code);
  res.status(204).end();
});

applicantRouter.get('/:code/timeline', async (req, res) => {
  const detail = await getMyApplication(req.user!.id, req.params.code);
  sendData(res, detail.timeline);
});

async function getDocumentFileByToken(code: string, documentId: number) {
  const { prisma } = await import('../../lib/prisma.js');
  const doc = await prisma.applicationDocument.findFirst({
    where: { id: documentId, application: { code } },
  });
  if (!doc) {
    throw new AppError(404, 'NOT_FOUND', 'Berkas tidak ditemukan.');
  }
  return doc;
}

/**
 * Unduhan berkas: tanpa guard sesi — akses hanya lewat token bertanda
 * tangan yang valid, atau sesi pemilik lamaran.
 */
export const documentDownloadRouter = Router();

documentDownloadRouter.get('/:code/documents/:documentId/download', async (req, res) => {
  const documentId = Number(req.params.documentId);
  const token = typeof req.query.token === 'string' ? req.query.token : '';
  const doc = token && verifyDocumentToken(documentId, token)
    ? await getDocumentFileByToken(req.params.code, documentId)
    : await getDocumentFile(req.session?.userId ?? -1, req.params.code, documentId);

  const buffer = await readFile(resolve(env.UPLOAD_DIR, doc.storagePath));
  res.setHeader('Content-Type', doc.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(doc.originalName)}"`);
  res.send(buffer);
});

export const trackingRouter = Router();

trackingRouter.post('/', async (req, res) => {
  const input = trackingSchema.parse(req.body);
  sendData(res, await trackApplication(input.code, input.email));
});
