import { Router } from 'express';
import { sendData } from '../../lib/http.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { createExportSchema, vacancyRecapQuerySchema } from './reports.schema.js';
import {
  createExport,
  getExportFile,
  getFunnel,
  getSummary,
  getVacancyRecap,
  listExports,
} from './reports.service.js';

const staffRead = [requireAuth, requireRole('admin', 'hrd', 'pimpinan')];
const staffWrite = [requireAuth, requireRole('admin', 'hrd')];

export const reportsRouter = Router();

reportsRouter.get('/reports/summary', ...staffRead, async (_req, res) => {
  sendData(res, await getSummary());
});

reportsRouter.get('/reports/funnel', ...staffRead, async (req, res) => {
  const { vacancyId } = vacancyRecapQuerySchema.parse(req.query);
  sendData(res, await getFunnel(vacancyId));
});

reportsRouter.get('/reports/vacancies/:id', ...staffRead, async (req, res) => {
  sendData(res, await getVacancyRecap(Number(req.params.id)));
});

reportsRouter.post('/exports', ...staffWrite, async (req, res) => {
  const input = createExportSchema.parse(req.body);
  const record = await createExport(req.user!.id, input);
  sendData(
    res,
    {
      id: record.id,
      type: record.type,
      status: record.status,
      filePath: record.filePath,
      completedAt: record.completedAt,
      createdAt: record.createdAt,
    },
    201,
  );
});

reportsRouter.get('/exports', ...staffRead, async (_req, res) => {
  const records = await listExports();
  sendData(
    res,
    records.map((record) => ({
      id: record.id,
      type: record.type,
      status: record.status,
      completedAt: record.completedAt,
      createdAt: record.createdAt,
    })),
  );
});

reportsRouter.get('/exports/:id/download', ...staffRead, async (req, res) => {
  const { absolutePath, fileName } = await getExportFile(Number(req.params.id));
  res.download(absolutePath, fileName, { headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
});
