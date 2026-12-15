import { Router } from 'express';
import { sendData } from '../../lib/http.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import {
  createObjectionSchema,
  decideObjectionSchema,
  objectionListQuerySchema,
} from './objections.schema.js';
import {
  createObjection,
  decideObjection,
  listAdminObjections,
  listMyObjections,
} from './objections.service.js';

export const applicantObjectionsRouter = Router();

applicantObjectionsRouter.use(requireAuth, requireRole('applicant'));

applicantObjectionsRouter.post('/:code/objections', async (req, res) => {
  const input = createObjectionSchema.parse(req.body);
  sendData(res, await createObjection(req.user!.id, req.params.code, input), 201);
});

applicantObjectionsRouter.get('/:code/objections', async (req, res) => {
  sendData(res, await listMyObjections(req.user!.id, req.params.code));
});

export const adminObjectionsRouter = Router();

adminObjectionsRouter.use(requireAuth, requireRole('admin', 'hrd'));

adminObjectionsRouter.get('/', async (req, res) => {
  const { status } = objectionListQuerySchema.parse(req.query);
  sendData(res, await listAdminObjections(status));
});

adminObjectionsRouter.post('/:id/decide', async (req, res) => {
  const input = decideObjectionSchema.parse(req.body);
  sendData(res, await decideObjection(req.user!.id, Number(req.params.id), input));
});
