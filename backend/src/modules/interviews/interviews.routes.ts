import { Router } from 'express';
import { sendData } from '../../lib/http.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import {
  interviewCreateSchema,
  interviewListQuerySchema,
  interviewScoreSchema,
  interviewUpdateSchema,
} from './interviews.schema.js';
import {
  createInterview,
  getInterview,
  listInterviews,
  transitionInterview,
  updateInterview,
  upsertInterviewScore,
} from './interviews.service.js';

const staffRead = [requireAuth, requireRole('admin', 'hrd', 'interviewer', 'pimpinan')];
const staffWrite = [requireAuth, requireRole('admin', 'hrd')];

export const adminInterviewsRouter = Router();

adminInterviewsRouter.get('/', ...staffRead, async (req, res) => {
  const query = interviewListQuerySchema.parse(req.query);
  sendData(res, await listInterviews(req.user!, query));
});

adminInterviewsRouter.post('/', ...staffWrite, async (req, res) => {
  const input = interviewCreateSchema.parse(req.body);
  sendData(res, await createInterview(req.user!, input), 201);
});

adminInterviewsRouter.get('/:id', ...staffRead, async (req, res) => {
  sendData(res, await getInterview(req.user!, Number(req.params.id)));
});

adminInterviewsRouter.patch('/:id', ...staffWrite, async (req, res) => {
  const input = interviewUpdateSchema.parse(req.body);
  sendData(res, await updateInterview(req.user!, Number(req.params.id), input));
});

adminInterviewsRouter.post('/:id/cancel', ...staffWrite, async (req, res) => {
  sendData(res, await transitionInterview(req.user!, Number(req.params.id), 'cancel'));
});

adminInterviewsRouter.post('/:id/complete', ...staffWrite, async (req, res) => {
  sendData(res, await transitionInterview(req.user!, Number(req.params.id), 'complete'));
});

adminInterviewsRouter.post(
  '/:id/scores',
  requireAuth,
  requireRole('admin', 'hrd', 'interviewer'),
  async (req, res) => {
    const input = interviewScoreSchema.parse(req.body);
    sendData(res, await upsertInterviewScore(req.user!, Number(req.params.id), input), 201);
  },
);
