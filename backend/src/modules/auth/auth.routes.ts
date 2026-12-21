import { Router, type Request, type Response } from 'express';
import { env } from '../../config/env.js';
import { createCsrfToken, issueCsrfToken, requireCsrf } from '../../lib/csrf.js';
import { AppError } from '../../lib/errors.js';
import { clientIp, sendData } from '../../lib/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { authLimiter, loginLimiter } from '../../middleware/rateLimit.js';
import {
  loginSchema,
  registerSchema,
  twoFactorCodeSchema,
  twoFactorDisableSchema,
} from './auth.schema.js';
import {
  authenticateUser,
  disableTwoFactor,
  enableTwoFactor,
  findAuthUser,
  recordSuccessfulLogin,
  registerUser,
  setupTwoFactor,
  toAuthUser,
  verifyTwoFactorCode,
} from './auth.service.js';

export const authRouter = Router();

function regenerateSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
}

function destroySession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.destroy((error) => (error ? reject(error) : resolve()));
  });
}

function clearAuthCookies(res: Response): void {
  res.clearCookie(env.SESSION_COOKIE_NAME, { path: '/' });
  res.clearCookie(env.CSRF_COOKIE_NAME, { path: '/' });
}

function loginMeta(req: Request) {
  return { ip: clientIp(req), userAgent: req.get('user-agent') };
}

authRouter.get('/csrf', issueCsrfToken);

authRouter.post('/register', authLimiter, requireCsrf, async (req, res) => {
  const input = registerSchema.parse(req.body);
  const user = await registerUser(input, clientIp(req));

  await regenerateSession(req);
  req.session.userId = user.id;
  const csrfToken = createCsrfToken(req, res);

  sendData(res, { user: toAuthUser(user), csrfToken }, 201);
});

authRouter.post('/login', authLimiter, requireCsrf, loginLimiter, async (req, res) => {
  const input = loginSchema.parse(req.body);
  const user = await authenticateUser(input.email, input.password);

  await regenerateSession(req);

  if (user.twoFactorEnabled && user.twoFactorSecret) {
    req.session.pending2faUserId = user.id;
    const csrfToken = createCsrfToken(req, res);
    sendData(res, { twoFactorRequired: true, csrfToken });
    return;
  }

  req.session.userId = user.id;
  const csrfToken = createCsrfToken(req, res);
  await recordSuccessfulLogin(user, loginMeta(req));

  sendData(res, { user: toAuthUser(user), csrfToken });
});

authRouter.post('/2fa/verify', authLimiter, requireCsrf, async (req, res) => {
  const { code } = twoFactorCodeSchema.parse(req.body);
  const pendingId = req.session.pending2faUserId;

  if (!pendingId) {
    throw new AppError(401, 'NO_PENDING_2FA', 'Tidak ada proses 2FA yang menunggu.');
  }

  const user = await findAuthUser(pendingId);
  if (!user?.twoFactorEnabled || !user.twoFactorSecret) {
    throw new AppError(401, 'INVALID_2FA_STATE', 'Status 2FA tidak valid.');
  }

  if (!(await verifyTwoFactorCode(user.twoFactorSecret, code))) {
    throw new AppError(401, 'INVALID_2FA_CODE', 'Kode 2FA tidak valid.');
  }

  await regenerateSession(req);
  req.session.userId = user.id;
  const csrfToken = createCsrfToken(req, res);
  await recordSuccessfulLogin(user, loginMeta(req));

  sendData(res, { user: toAuthUser(user), csrfToken });
});

authRouter.get('/me', requireAuth, (req, res) => {
  sendData(res, { user: req.user });
});

authRouter.post('/logout', requireAuth, requireCsrf, async (req, res) => {
  await destroySession(req);
  clearAuthCookies(res);
  res.status(204).end();
});

authRouter.post('/2fa/setup', requireAuth, requireCsrf, async (req, res) => {
  const setup = await setupTwoFactor(req.user!);
  sendData(res, setup);
});

authRouter.post('/2fa/enable', requireAuth, requireCsrf, async (req, res) => {
  const { code } = twoFactorCodeSchema.parse(req.body);
  await enableTwoFactor(req.user!.id, code);
  sendData(res, { twoFactorEnabled: true });
});

authRouter.post('/2fa/disable', requireAuth, requireCsrf, async (req, res) => {
  const input = twoFactorDisableSchema.parse(req.body);
  await disableTwoFactor(req.user!.id, input.password, input.code);
  sendData(res, { twoFactorEnabled: false });
});
