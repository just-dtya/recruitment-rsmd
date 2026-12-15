import { Router } from 'express';
import { env } from '../../config/env.js';
import { sendData } from '../../lib/http.js';
import { createDocumentToken } from '../../lib/signedUrl.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import {
  assignApplicationSchema,
  createApplicationNoteSchema,
  listApplicationsQuerySchema,
  listUsersQuerySchema,
  reviewDocumentSchema,
  transitionApplicationSchema,
} from './admin-applications.schema.js';
import {
  addApplicationNote,
  assignApplication,
  deleteStaffApplication,
  deleteStaffDocument,
  getStaffDocumentContext,
  getStaffApplicationDetail,
  listStaffApplications,
  listStaffUsers,
  removeAssignment,
  reviewApplicationDocument,
  transitionApplication,
} from './admin-applications.service.js';

function parseId(raw: string): number {
  return Number(raw);
}

const staffRead = [requireAuth, requireRole('admin', 'hrd', 'interviewer', 'pimpinan')];
const staffWrite = [requireAuth, requireRole('admin', 'hrd')];

export const adminApplicationsRouter = Router();

adminApplicationsRouter.get('/applications', ...staffRead, async (req, res) => {
  const query = listApplicationsQuerySchema.parse(req.query);
  sendData(res, await listStaffApplications(req.user!, query));
});

adminApplicationsRouter.get('/applications/:id', ...staffRead, async (req, res) => {
  sendData(res, await getStaffApplicationDetail(req.user!, parseId(req.params.id)));
});

adminApplicationsRouter.delete('/applications/:id', ...staffWrite, async (req, res) => {
  await deleteStaffApplication(parseId(req.params.id));
  res.status(204).end();
});

adminApplicationsRouter.post('/applications/:id/transition', ...staffWrite, async (req, res) => {
  const input = transitionApplicationSchema.parse(req.body);
  sendData(res, await transitionApplication(req.user!, parseId(req.params.id), input));
});

adminApplicationsRouter.post('/applications/:id/notes', ...staffWrite, async (req, res) => {
  const input = createApplicationNoteSchema.parse(req.body);
  sendData(res, await addApplicationNote(req.user!, parseId(req.params.id), input), 201);
});

adminApplicationsRouter.post('/applications/:id/assign', ...staffWrite, async (req, res) => {
  const input = assignApplicationSchema.parse(req.body);
  sendData(res, await assignApplication(req.user!, parseId(req.params.id), input), 201);
});

adminApplicationsRouter.delete(
  '/applications/:id/assign/:assignmentId',
  ...staffWrite,
  async (req, res) => {
    await removeAssignment(parseId(req.params.id), parseId(req.params.assignmentId));
    res.status(204).end();
  },
);

adminApplicationsRouter.post(
  '/applications/:id/documents/:documentId/review',
  ...staffWrite,
  async (req, res) => {
    const input = reviewDocumentSchema.parse(req.body);
    const doc = await reviewApplicationDocument(
      req.user!,
      parseId(req.params.id),
      parseId(req.params.documentId),
      input,
    );
    sendData(res, {
      id: doc.id,
      status: doc.status,
      notes: doc.notes,
      reviewedAt: doc.reviewedAt,
    });
  },
);

adminApplicationsRouter.delete(
  '/applications/:id/documents/:documentId',
  ...staffWrite,
  async (req, res) => {
    await deleteStaffDocument(parseId(req.params.id), parseId(req.params.documentId));
    res.status(204).end();
  },
);

adminApplicationsRouter.get(
  '/applications/:id/documents/:documentId/url',
  ...staffRead,
  async (req, res) => {
    const doc = await getStaffDocumentContext(
      parseId(req.params.id),
      parseId(req.params.documentId),
    );
    const { token, expiresAt } = createDocumentToken(doc.id);
    const base = env.API_URL.replace(/\/$/, '');
    sendData(res, {
      url: `${base}/api/v1/applications/${doc.application.code}/documents/${doc.id}/download?token=${token}`,
      expiresAt,
    });
  },
);

adminApplicationsRouter.get('/users', ...staffWrite, async (req, res) => {
  const query = listUsersQuerySchema.parse(req.query);
  sendData(res, await listStaffUsers(query.scope, query.activeOnly === 'true'));
});
