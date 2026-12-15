import { createClient } from 'redis';
import { env } from '../config/env.js';
import { logger } from './logger.js';

export const redis = createClient({ url: env.REDIS_URL });

redis.on('error', (error) => {
  logger.error({ err: error }, 'Kesalahan koneksi Redis');
});

let connecting: Promise<unknown> | null = null;

export async function connectRedis(): Promise<void> {
  if (redis.isOpen) return;
  connecting ??= redis.connect();
  await connecting;
  connecting = null;
}

export async function disconnectRedis(): Promise<void> {
  if (redis.isOpen) {
    await redis.quit();
  }
}
