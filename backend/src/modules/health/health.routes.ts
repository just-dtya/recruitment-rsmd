import { Router } from 'express';
import { env } from '../../config/env.js';
import { sendData, sendError } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { redis } from '../../lib/redis.js';

export const healthRouter = Router();
const startedAt = Date.now();

healthRouter.get('/', (_req, res) => {
  sendData(res, {
    status: 'ok',
    service: 'penerimaanpegawai-api',
    version: '0.1.0',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/ready', async (_req, res) => {
  const checks: Record<string, 'ok' | 'fail'> = {};

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = 'ok';
  } catch {
    checks.database = 'fail';
  }

  try {
    checks.redis = redis.isOpen ? ((await redis.ping()) === 'PONG' ? 'ok' : 'fail') : 'fail';
  } catch {
    checks.redis = 'fail';
  }

  const ready = Object.values(checks).every((value) => value === 'ok');
  if (!ready) {
    sendError(res, 503, 'NOT_READY', 'Layanan belum siap.', { checks });
    return;
  }

  sendData(res, { status: 'ready', checks, timestamp: new Date().toISOString() });
});
