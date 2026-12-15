import { Router } from 'express';
import { sendData } from '../../lib/http.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { createAnnouncementSchema, updateAnnouncementSchema } from './announcements.schema.js';
import {
  createAnnouncement,
  deleteAnnouncement,
  getPublicAnnouncementBySlug,
  listAdminAnnouncements,
  listPublicAnnouncements,
  publishAnnouncement,
  unpublishAnnouncement,
  updateAnnouncement,
} from './announcements.service.js';
import { z } from 'zod';

export const publicAnnouncementsRouter = Router();

publicAnnouncementsRouter.get('/', async (_req, res) => {
  sendData(res, await listPublicAnnouncements());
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

adminAnnouncementsRouter.post('/', async (req, res) => {
  const input = createAnnouncementSchema.parse(req.body);
  sendData(res, await createAnnouncement(input, req.user!.id), 201);
});

adminAnnouncementsRouter.patch('/:id', async (req, res) => {
  const input = updateAnnouncementSchema.parse(req.body);
  sendData(res, await updateAnnouncement(Number(req.params.id), input));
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
