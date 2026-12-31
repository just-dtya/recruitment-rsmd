import { Router, type RequestHandler } from 'express';
import multer, { MulterError } from 'multer';
import { z } from 'zod';
import { AppError } from '../../lib/errors.js';
import { sendData } from '../../lib/http.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { MAX_ANNOUNCEMENT_PDF_BYTES } from './announcements.file.js';
import { createAnnouncementSchema, updateAnnouncementSchema } from './announcements.schema.js';
import {
  createAnnouncement,
  deleteAnnouncement,
  getAnnouncementAttachmentById,
  getPublicAnnouncementAttachment,
  getPublicAnnouncementBySlug,
  listAdminAnnouncements,
  listPublicAnnouncements,
  publishAnnouncement,
  removeAnnouncementAttachment,
  unpublishAnnouncement,
  updateAnnouncement,
  uploadAnnouncementAttachment,
} from './announcements.service.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_ANNOUNCEMENT_PDF_BYTES, files: 1 },
});

const parseAttachment: RequestHandler = (req, res, next) => {
  upload.single('attachment')(req, res, (error) => {
    if (error instanceof MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return next(
        new AppError(400, 'FILE_TOO_LARGE', 'Ukuran lampiran PDF melebihi batas maksimal 5 MB.'),
      );
    }
    if (error) {
      return next(new AppError(400, 'FILE_INVALID', 'Lampiran PDF tidak valid.'));
    }
    return next();
  });
};

function sendPdf(res: Parameters<RequestHandler>[1], attachment: { buffer: Buffer; filename: string }) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${attachment.filename}"`);
  res.setHeader('Cache-Control', 'private, max-age=60');
  res.send(attachment.buffer);
}

export const publicAnnouncementsRouter = Router();

publicAnnouncementsRouter.get('/', async (_req, res) => {
  sendData(res, await listPublicAnnouncements());
});

publicAnnouncementsRouter.get('/:slug/attachment', async (req, res) => {
  sendPdf(res, await getPublicAnnouncementAttachment(req.params.slug));
});

publicAnnouncementsRouter.get('/:slug', async (req, res) => {
  sendData(res, await getPublicAnnouncementBySlug(req.params.slug));
});

const vacancyQuery = z.object({
  vacancyId: z.coerce.number().int().positive().optional(),
});

export const adminAnnouncementsRouter = Router();

adminAnnouncementsRouter.use(requireAuth, requireRole('admin', 'hrd'));

adminAnnouncementsRouter.get('/', async (req, res) => {
  const { vacancyId } = vacancyQuery.parse(req.query);
  sendData(res, await listAdminAnnouncements(vacancyId));
});

adminAnnouncementsRouter.post('/', parseAttachment, async (req, res) => {
  const input = createAnnouncementSchema.parse(req.body);
  const file = req.file
    ? { buffer: req.file.buffer, originalName: req.file.originalname }
    : null;
  sendData(res, await createAnnouncement(input, req.user!.id, file), 201);
});

adminAnnouncementsRouter.patch('/:id', async (req, res) => {
  const input = updateAnnouncementSchema.parse(req.body);
  sendData(res, await updateAnnouncement(Number(req.params.id), input));
});

adminAnnouncementsRouter.get('/:id/attachment', async (req, res) => {
  sendPdf(res, await getAnnouncementAttachmentById(Number(req.params.id)));
});

adminAnnouncementsRouter.post('/:id/attachment', parseAttachment, async (req, res) => {
  if (!req.file) {
    throw new AppError(400, 'FILE_REQUIRED', 'Lampiran PDF wajib dipilih.');
  }
  sendData(
    res,
    await uploadAnnouncementAttachment(Number(req.params.id), {
      buffer: req.file.buffer,
      originalName: req.file.originalname,
    }),
  );
});

adminAnnouncementsRouter.delete('/:id/attachment', async (req, res) => {
  await removeAnnouncementAttachment(Number(req.params.id));
  res.status(204).end();
});

adminAnnouncementsRouter.post('/:id/publish', async (req, res) => {
  sendData(res, await publishAnnouncement(Number(req.params.id), req.user!.id));
});

adminAnnouncementsRouter.post('/:id/unpublish', async (req, res) => {
  sendData(res, await unpublishAnnouncement(Number(req.params.id)));
});

adminAnnouncementsRouter.delete('/:id', async (req, res) => {
  await deleteAnnouncement(Number(req.params.id));
  res.status(204).end();
});
