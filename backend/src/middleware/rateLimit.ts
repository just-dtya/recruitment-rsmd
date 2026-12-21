import type { Request, Response } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { isTest } from '../config/env.js';
import { sendError } from '../lib/http.js';

export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 5 * 60 * 1000;

function requestIp(req: Request): string {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp && req.headers['cf-ray']) return cfIp;
  return req.ip ?? 'unknown';
}

export function loginAttemptKey(ip: string, email: string): string {
  return `${ipKeyGenerator(ip)}:${email.trim().toLowerCase()}`;
}

function loginKeyGenerator(req: Request): string {
  const body = req.body as { email?: unknown } | undefined;
  const email = typeof body?.email === 'string' ? body.email : '';
  return loginAttemptKey(requestIp(req), email);
}

function loginLimitHandler(req: Request, res: Response): void {
  const info = (req as Request & { rateLimit?: { resetTime?: Date } }).rateLimit;
  const retryAfterSeconds = info?.resetTime
    ? Math.max(1, Math.ceil((info.resetTime.getTime() - Date.now()) / 1000))
    : Math.ceil(LOGIN_WINDOW_MS / 1000);
  res.setHeader('Retry-After', String(retryAfterSeconds));
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  sendError(
    res,
    429,
    'LOGIN_RATE_LIMITED',
    `Terlalu banyak percobaan masuk yang gagal. Coba lagi dalam ${minutes} menit.`,
    { retryAfterSeconds },
  );
}

const common = {
  standardHeaders: 'draft-8' as const,
  legacyHeaders: false,
  skip: () => isTest,
  keyGenerator: (req: Request) => ipKeyGenerator(requestIp(req)),
  handler: (_req: Request, res: Response) => {
    sendError(res, 429, 'RATE_LIMITED', 'Terlalu banyak permintaan. Coba lagi nanti.');
  },
};

export const generalLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 300,
});

export const authLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 20,
});

export function createLoginLimiter(options: { skip?: () => boolean } = {}) {
  return rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: options.skip ?? (() => isTest),
    windowMs: LOGIN_WINDOW_MS,
    limit: LOGIN_MAX_FAILURES,
    skipSuccessfulRequests: true,
    keyGenerator: loginKeyGenerator,
    handler: loginLimitHandler,
  });
}

export const loginLimiter = createLoginLimiter();

export const uploadLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 60,
});
