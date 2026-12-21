import { Router } from 'express';
import { sendData } from '../../lib/http.js';
import { NotFoundError } from '../../lib/errors.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import {
  createEducationLevelSchema,
  createEmploymentTypeSchema,
  createPositionSchema,
  createWorkUnitSchema,
  formationCodeSettingSchema,
  updateEducationLevelSchema,
  updateEmploymentTypeSchema,
  updatePositionSchema,
  updateWorkUnitSchema,
} from './master-data.schema.js';
import {
  createEducationLevel,
  createEmploymentType,
  createPosition,
  createWorkUnit,
  deleteEducationLevel,
  deleteEmploymentType,
  deletePosition,
  deleteWorkUnit,
  getFormationCodeSetting,
  getPublicMasterData,
  listDocumentTypes,
  listEducationLevels,
  listEmploymentTypes,
  listPositions,
  listWorkUnits,
  updateEducationLevel,
  updateEmploymentType,
  updateFormationCodeSetting,
  updatePosition,
  updateWorkUnit,
} from './master-data.service.js';

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new NotFoundError('Data master tidak ditemukan.');
  }
  return id;
}

export const publicMasterDataRouter = Router();

publicMasterDataRouter.get('/', async (_req, res) => {
  sendData(res, await getPublicMasterData());
});

export const adminMasterDataRouter = Router();

adminMasterDataRouter.use(requireAuth, requireRole('admin', 'hrd'));

adminMasterDataRouter.get('/work-units', async (_req, res) => {
  sendData(res, await listWorkUnits());
});

adminMasterDataRouter.post('/work-units', async (req, res) => {
  const input = createWorkUnitSchema.parse(req.body);
  sendData(res, await createWorkUnit(input), 201);
});

adminMasterDataRouter.patch('/work-units/:id', async (req, res) => {
  const input = updateWorkUnitSchema.parse(req.body);
  sendData(res, await updateWorkUnit(parseId(req.params.id), input));
});

adminMasterDataRouter.delete('/work-units/:id', async (req, res) => {
  await deleteWorkUnit(parseId(req.params.id));
  res.status(204).end();
});

adminMasterDataRouter.get('/positions', async (_req, res) => {
  sendData(res, await listPositions());
});

adminMasterDataRouter.post('/positions', async (req, res) => {
  const input = createPositionSchema.parse(req.body);
  sendData(res, await createPosition(input), 201);
});

adminMasterDataRouter.patch('/positions/:id', async (req, res) => {
  const input = updatePositionSchema.parse(req.body);
  sendData(res, await updatePosition(parseId(req.params.id), input));
});

adminMasterDataRouter.delete('/positions/:id', async (req, res) => {
  await deletePosition(parseId(req.params.id));
  res.status(204).end();
});

adminMasterDataRouter.get('/education-levels', async (_req, res) => {
  sendData(res, await listEducationLevels());
});

adminMasterDataRouter.post('/education-levels', async (req, res) => {
  const input = createEducationLevelSchema.parse(req.body);
  sendData(res, await createEducationLevel(input), 201);
});

adminMasterDataRouter.patch('/education-levels/:id', async (req, res) => {
  const input = updateEducationLevelSchema.parse(req.body);
  sendData(res, await updateEducationLevel(parseId(req.params.id), input));
});

adminMasterDataRouter.delete('/education-levels/:id', async (req, res) => {
  await deleteEducationLevel(parseId(req.params.id));
  res.status(204).end();
});

adminMasterDataRouter.get('/formation-code-setting', async (_req, res) => {
  sendData(res, await getFormationCodeSetting());
});

adminMasterDataRouter.put('/formation-code-setting', async (req, res) => {
  const input = formationCodeSettingSchema.parse(req.body);
  sendData(res, await updateFormationCodeSetting(input));
});

adminMasterDataRouter.get('/document-types', async (_req, res) => {
  sendData(res, await listDocumentTypes());
});

adminMasterDataRouter.get('/employment-types', async (_req, res) => {
  sendData(res, await listEmploymentTypes());
});

adminMasterDataRouter.post('/employment-types', async (req, res) => {
  const input = createEmploymentTypeSchema.parse(req.body);
  sendData(res, await createEmploymentType(input), 201);
});

adminMasterDataRouter.patch('/employment-types/:id', async (req, res) => {
  const input = updateEmploymentTypeSchema.parse(req.body);
  sendData(res, await updateEmploymentType(parseId(req.params.id), input));
});

adminMasterDataRouter.delete('/employment-types/:id', async (req, res) => {
  await deleteEmploymentType(parseId(req.params.id));
  res.status(204).end();
});
