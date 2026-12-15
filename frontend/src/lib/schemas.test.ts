import { describe, expect, it } from 'vitest';
import { loginFormSchema, registerFormSchema } from './schemas';
import { zodValidation } from './validation';

const validRegistration = {
  name: 'Budi Santoso',
  email: 'budi@example.com',
  phone: '081234567890',
  password: 'KataSandi123',
  confirmPassword: 'KataSandi123',
  consent: true,
};

describe('loginFormSchema', () => {
  it('menolak email tidak valid', () => {
    const result = loginFormSchema.safeParse({ email: 'bukan-email', password: 'x' });
    expect(result.success).toBe(false);
  });

  it('menerima kredensial valid', () => {
    const result = loginFormSchema.safeParse({
      email: 'budi@example.com',
      password: 'KataSandi123',
    });
    expect(result.success).toBe(true);
  });
});

describe('registerFormSchema', () => {
  it('menerima data registrasi yang valid', () => {
    expect(registerFormSchema.safeParse(validRegistration).success).toBe(true);
  });

  it('menolak kata sandi lemah', () => {
    const result = registerFormSchema.safeParse({
      ...validRegistration,
      password: 'pendek',
      confirmPassword: 'pendek',
    });
    expect(result.success).toBe(false);
  });

  it('menolak konfirmasi kata sandi yang berbeda', () => {
    const result = registerFormSchema.safeParse({
      ...validRegistration,
      confirmPassword: 'KataSandi456',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path.includes('confirmPassword'))).toBe(true);
    }
  });

  it('mewajibkan persetujuan privasi', () => {
    const result = registerFormSchema.safeParse({ ...validRegistration, consent: false });
    expect(result.success).toBe(false);
  });
});

describe('zodValidation', () => {
  it('mengubah issue Zod menjadi pesan per field', () => {
    const validate = zodValidation(loginFormSchema);
    const errors = validate({ email: 'salah', password: '' });

    expect(errors.email).toBeTypeOf('string');
    expect(errors.password).toBeTypeOf('string');
  });

  it('mengembalikan objek kosong untuk data valid', () => {
    const validate = zodValidation(loginFormSchema);
    expect(validate({ email: 'budi@example.com', password: 'KataSandi123' })).toEqual({});
  });
});
