import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '../src/app.js';

let app: Express;

beforeAll(async () => {
  app = await createApp();
});

describe('health', () => {
  it('mengembalikan status ok', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ok');
    expect(response.body.data.service).toBe('penerimaanpegawai-api');
    expect(response.headers['x-request-id']).toBeTruthy();
  });

  it('mengembalikan 404 dengan format error konsisten', async () => {
    const response = await request(app).get('/api/v1/tidak-ada');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});

describe('csrf', () => {
  it('menerbitkan token dan cookie', async () => {
    const agent = request.agent(app);
    const response = await agent.get('/api/v1/auth/csrf');

    expect(response.status).toBe(200);
    expect(response.body.data.token).toBeTypeOf('string');
    expect(response.headers['set-cookie']?.join(';')).toContain('pp_csrf=');
  });

  it('menolak POST tanpa token csrf', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com', password: 'password123' });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('CSRF_INVALID');
  });

  it('menerima POST dengan token csrf dan memvalidasi body', async () => {
    const agent = request.agent(app);
    const csrf = await agent.get('/api/v1/auth/csrf');
    const token = csrf.body.data.token as string;

    const response = await agent
      .post('/api/v1/auth/register')
      .set('x-csrf-token', token)
      .send({ name: 'A', email: 'bukan-email', password: 'pendek', consent: false });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.fields.length).toBeGreaterThan(0);
  });
});
