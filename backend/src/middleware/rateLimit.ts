import type { Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { isTest } from '../config/env.js';
import { sendError } from '../lib/http.js';

const common = {
  standardHeaders: 'draft-8' as const,
  legacyHeaders: false,
  skip: () => isTest,
  keyGenerator: (req: Request) => {
    const cfIp = req.headers['cf-connecting-ip'];
    if (typeof cfIp === 'string' && cfIp && req.headers['cf-ray']) return cfIp;
    return req.ip ?? 'unknown';
  },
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

export const uploadLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 60,
});
