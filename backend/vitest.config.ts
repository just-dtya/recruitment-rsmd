import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      PORT: '3100',
      APP_URL: 'http://localhost:5173',
      API_URL: 'http://localhost:3100',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/penerimaanpegawai_test',
      REDIS_URL: 'redis://localhost:6379',
      SESSION_SECRET: 'test-session-secret-0123456789abcdef0123456789abcdef',
      ENCRYPTION_KEY: 'test-encryption-key-0123456789abcdef0123456789abcdef',
    },
  },
});
