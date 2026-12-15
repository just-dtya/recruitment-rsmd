import crypto from 'node:crypto';
import type { Request, RequestHandler, Response } from 'express';
import { cookieSecure, env } from '../config/env.js';
import { AppError } from './errors.js';

const CSRF_HEADER = 'x-csrf-token';
const CSRF_MAX_AGE_MS = env.SESSION_TTL_SECONDS * 1000;

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createCsrfToken(req: Request, res: Response): string {
  const token = crypto.randomBytes(32).toString('base64url');
  req.session.csrfHash = hashToken(token);
  res.cookie(env.CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: cookieSecure && req.secure,
    path: '/',
    maxAge: CSRF_MAX_AGE_MS,
  });
  return token;
}

export const issueCsrfToken: RequestHandler = (req, res) => {
  const token = createCsrfToken(req, res);
  res.json({ data: { token } });
};

export const requireCsrf: RequestHandler = (req, _res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }

  const header = req.get(CSRF_HEADER);
  const cookie = req.cookies?.[env.CSRF_COOKIE_NAME] as string | undefined;
  const expected = req.session?.csrfHash;

  if (!header || !cookie || !expected || header !== cookie) {
    return next(new AppError(403, 'CSRF_INVALID', 'Token CSRF tidak valid atau kedaluwarsa.'));
  }

  const actualHash = Buffer.from(hashToken(header));
  const expectedHash = Buffer.from(expected);

  if (
    actualHash.length !== expectedHash.length ||
    !crypto.timingSafeEqual(actualHash, expectedHash)
  ) {
    return next(new AppError(403, 'CSRF_INVALID', 'Token CSRF tidak valid atau kedaluwarsa.'));
  }

  return next();
};
