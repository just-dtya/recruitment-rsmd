import { describe, expect, it } from 'vitest';
import { loginSchema, passwordSchema, registerSchema } from '../src/modules/auth/auth.schema.js';

describe('auth schema', () => {
  it('menolak kata sandi lemah', () => {
    expect(passwordSchema.safeParse('pendek').success).toBe(false);
    expect(passwordSchema.safeParse('tanpaangka').success).toBe(false);
    expect(passwordSchema.safeParse('KataSandi123').success).toBe(true);
  });

  it('menormalisasi email pada registrasi', () => {
    const result = registerSchema.parse({
      name: 'Budi Santoso',
      email: 'Budi@Example.COM',
      password: 'KataSandi123',
      consent: true,
    });

    expect(result.email).toBe('budi@example.com');
  });

  it('mewajibkan persetujuan privasi', () => {
    const result = registerSchema.safeParse({
      name: 'Budi Santoso',
      email: 'budi@example.com',
      password: 'KataSandi123',
      consent: false,
    });

    expect(result.success).toBe(false);
  });

  it('menerima login minimal', () => {
    expect(loginSchema.safeParse({ email: 'budi@example.com', password: 'x' }).success).toBe(true);
  });
});
