import { Router } from 'express';
import { sendData } from '../../lib/http.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import {
  changeManagedUserPasswordSchema,
  createManagedUserSchema,
  updateManagedUserSchema,
  upsertSettingSchema,
} from './settings.schema.js';
import {
  changeManagedUserPassword,
  createManagedUser,
  getPublicSiteIdentity,
  listSettings,
  updateManagedUser,
  upsertSetting,
} from './settings.service.js';

const staffOnly = [requireAuth, requireRole('admin', 'hrd')];

export const publicSiteRouter = Router();

publicSiteRouter.get('/', async (_req, res) => {
  sendData(res, await getPublicSiteIdentity());
});

export const settingsRouter = Router();

settingsRouter.get('/settings', ...staffOnly, async (_req, res) => {
  sendData(res, await listSettings());
});

settingsRouter.put('/settings', ...staffOnly, async (req, res) => {
  const input = upsertSettingSchema.parse(req.body);
  sendData(res, await upsertSetting(input.key, input.value, req.user!.id));
});

settingsRouter.post('/users', ...staffOnly, async (req, res) => {
  const input = createManagedUserSchema.parse(req.body);
  sendData(res, await createManagedUser(input), 201);
});

settingsRouter.patch('/users/:id', ...staffOnly, async (req, res) => {
  const input = updateManagedUserSchema.parse(req.body);
  sendData(res, await updateManagedUser(Number(req.params.id), input));
});

settingsRouter.patch(
  '/users/:id/password',
  requireAuth,
  requireRole('admin'),
  async (req, res) => {
    const input = changeManagedUserPasswordSchema.parse(req.body);
    sendData(
      res,
      await changeManagedUserPassword(Number(req.params.id), input, req.sessionID),
    );
  },
);
