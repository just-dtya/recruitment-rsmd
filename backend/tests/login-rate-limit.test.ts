import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  createLoginLimiter,
  LOGIN_MAX_FAILURES,
  loginAttemptKey,
} from '../src/middleware/rateLimit.js';

function buildApp() {
  const app = express();
  app.use(express.json());
  app.post('/login', createLoginLimiter({ skip: () => false }), (req, res) => {
    if (req.body?.password === 'KataSandi123') {
      res.json({ data: { ok: true } });
      return;
    }
    res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Email atau kata sandi salah.' } });
  });
  return app;
}

describe('pembatasan percobaan login gagal', () => {
  it('menormalkan email dan memisahkan kunci per email', () => {
    expect(loginAttemptKey('203.0.113.10', ' Budi@Example.COM ')).toBe(
      loginAttemptKey('203.0.113.10', 'budi@example.com'),
    );
    expect(loginAttemptKey('203.0.113.10', 'budi@example.com')).not.toBe(
      loginAttemptKey('203.0.113.10', 'ani@example.com'),
    );
  });

  it('memblokir percobaan berikutnya setelah batas gagal tercapai', async () => {
    const app = buildApp();

    for (let attempt = 0; attempt < LOGIN_MAX_FAILURES; attempt += 1) {
      const response = await request(app)
        .post('/login')
        .send({ email: 'budi@example.com', password: 'salah' });
      expect(response.status).toBe(401);
    }

    const blocked = await request(app)
      .post('/login')
      .send({ email: 'Budi@Example.com', password: 'KataSandi123' });

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('LOGIN_RATE_LIMITED');
    expect(blocked.body.error.message).toContain('Coba lagi dalam');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);

    const otherEmail = await request(app)
      .post('/login')
      .send({ email: 'ani@example.com', password: 'salah' });
    expect(otherEmail.status).toBe(401);
  });

  it('tidak menghitung login yang berhasil sebagai percobaan gagal', async () => {
    const app = buildApp();
    const email = 'berhasil@example.com';

    for (let attempt = 0; attempt < LOGIN_MAX_FAILURES - 1; attempt += 1) {
      const failed = await request(app).post('/login').send({ email, password: 'salah' });
      expect(failed.status).toBe(401);
    }

    const success = await request(app)
      .post('/login')
      .send({ email, password: 'KataSandi123' });
    expect(success.status).toBe(200);

    const next = await request(app).post('/login').send({ email, password: 'salah' });
    expect(next.status).toBe(401);
  });
});
