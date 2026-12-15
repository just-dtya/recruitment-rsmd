import { Router } from 'express';
import { sendData } from '../../lib/http.js';
import { NotFoundError } from '../../lib/errors.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import {
  vacancyCreateSchema,
  vacancyStatusFilterSchema,
  vacancyUpdateSchema,
} from './vacancies.schema.js';
import {
  createVacancy,
  deleteVacancy,
  getAdminVacancy,
  getPublicVacancyBySlug,
  listAdminVacancies,
  listPublicVacancies,
  transitionVacancy,
  updateVacancy,
} from './vacancies.service.js';

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new NotFoundError('Lowongan tidak ditemukan.');
  }
  return id;
}

export const publicVacanciesRouter = Router();

publicVacanciesRouter.get('/', async (_req, res) => {
  sendData(res, await listPublicVacancies());
});

publicVacanciesRouter.get('/:slug', async (req, res) => {
  sendData(res, await getPublicVacancyBySlug(req.params.slug));
});

export const adminVacanciesRouter = Router();

adminVacanciesRouter.use(requireAuth, requireRole('admin', 'hrd'));

adminVacanciesRouter.get('/', async (req, res) => {
  const { status } = vacancyStatusFilterSchema.parse(req.query);
  sendData(res, await listAdminVacancies(status));
});

adminVacanciesRouter.post('/', async (req, res) => {
  const input = vacancyCreateSchema.parse(req.body);
  sendData(res, await createVacancy(input, req.user!.id), 201);
});

adminVacanciesRouter.get('/:id', async (req, res) => {
  sendData(res, await getAdminVacancy(parseId(req.params.id)));
});

adminVacanciesRouter.patch('/:id', async (req, res) => {
  const input = vacancyUpdateSchema.parse(req.body);
  sendData(res, await updateVacancy(parseId(req.params.id), input));
});

adminVacanciesRouter.delete('/:id', async (req, res) => {
  await deleteVacancy(parseId(req.params.id));
  res.status(204).end();
});

for (const action of ['publish', 'close', 'archive'] as const) {
  adminVacanciesRouter.post(`/:id/${action}`, async (req, res) => {
    sendData(res, await transitionVacancy(parseId(req.params.id), action));
  });
}
