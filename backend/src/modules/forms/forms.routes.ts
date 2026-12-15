import { Router } from 'express';
import { sendData } from '../../lib/http.js';
import { NotFoundError } from '../../lib/errors.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { createFormTemplateSchema, saveFormVersionSchema } from './forms.schema.js';
import {
  createFormTemplate,
  createFormVersion,
  deleteFormTemplate,
  deleteFormVersion,
  getFormTemplate,
  getFormVersion,
  listFormTemplates,
  listFormVersions,
  publishFormVersion,
  updateFormVersion,
} from './forms.service.js';
import { z } from 'zod';

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new NotFoundError('Data tidak ditemukan.');
  }
  return id;
}

const statusQuery = z.object({
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
});

export const adminFormsRouter = Router();

adminFormsRouter.use(requireAuth, requireRole('admin', 'hrd'));

adminFormsRouter.get('/form-templates', async (_req, res) => {
  sendData(res, await listFormTemplates());
});

adminFormsRouter.post('/form-templates', async (req, res) => {
  const input = createFormTemplateSchema.parse(req.body);
  sendData(res, await createFormTemplate(input, req.user!.id), 201);
});

adminFormsRouter.get('/form-templates/:id', async (req, res) => {
  sendData(res, await getFormTemplate(parseId(req.params.id)));
});

adminFormsRouter.delete('/form-templates/:id', async (req, res) => {
  await deleteFormTemplate(parseId(req.params.id));
  res.status(204).end();
});

adminFormsRouter.post('/form-templates/:id/versions', async (req, res) => {
  const { schema } = saveFormVersionSchema.parse(req.body);
  sendData(res, await createFormVersion(parseId(req.params.id), schema), 201);
});

adminFormsRouter.get('/form-template-versions', async (req, res) => {
  const { status } = statusQuery.parse(req.query);
  sendData(res, await listFormVersions(status));
});

adminFormsRouter.get('/form-template-versions/:id', async (req, res) => {
  sendData(res, await getFormVersion(parseId(req.params.id)));
});

adminFormsRouter.put('/form-template-versions/:id', async (req, res) => {
  const { schema } = saveFormVersionSchema.parse(req.body);
  sendData(res, await updateFormVersion(parseId(req.params.id), schema));
});

adminFormsRouter.post('/form-template-versions/:id/publish', async (req, res) => {
  sendData(res, await publishFormVersion(parseId(req.params.id), req.user!.id));
});

adminFormsRouter.delete('/form-template-versions/:id', async (req, res) => {
  await deleteFormVersion(parseId(req.params.id));
  res.status(204).end();
});
