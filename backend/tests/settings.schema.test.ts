import { describe, expect, it } from 'vitest';
import {
  changeManagedUserPasswordSchema,
  createManagedUserSchema,
  updateManagedUserSchema,
  upsertSettingSchema,
} from '../src/modules/settings/settings.schema.js';

describe('upsertSettingSchema', () => {
  it('menerima kunci titik yang valid', () => {
    expect(upsertSettingSchema.safeParse({ key: 'site.name', value: 'Baru' }).success).toBe(true);
  });

  it('menolak kunci dengan huruf besar atau spasi', () => {
    expect(upsertSettingSchema.safeParse({ key: 'Site Name', value: 1 }).success).toBe(false);
  });
});

describe('createManagedUserSchema', () => {
  it('menerima pengguna dengan peran staf', () => {
    const result = createManagedUserSchema.safeParse({
      name: 'Staf Uji',
      email: 'Staf@Example.com',
      password: 'KataSandi123',
      roles: ['interviewer'],
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe('staf@example.com');
  });

  it('menolak peran yang tidak dikenal', () => {
    const result = createManagedUserSchema.safeParse({
      name: 'Staf Uji',
      email: 'staf@example.com',
      password: 'KataSandi123',
      roles: ['superuser'],
    });
    expect(result.success).toBe(false);
  });

  it('menolak pembuatan akun dengan peran pelamar', () => {
    const result = createManagedUserSchema.safeParse({
      name: 'Pelamar Uji',
      email: 'pelamar@example.com',
      password: 'KataSandi123',
      roles: ['applicant'],
    });
    expect(result.success).toBe(false);
  });

  it('update menolak peran pelamar', () => {
    expect(updateManagedUserSchema.safeParse({ roles: ['applicant'] }).success).toBe(false);
    expect(updateManagedUserSchema.safeParse({ isActive: false }).success).toBe(true);
  });
});

describe('changeManagedUserPasswordSchema', () => {
  it('menerima password yang memenuhi kebijakan', () => {
    expect(changeManagedUserPasswordSchema.safeParse({ password: 'Baru123456' }).success).toBe(true);
  });

  it('menolak password terlalu pendek', () => {
    expect(changeManagedUserPasswordSchema.safeParse({ password: 'Baru1' }).success).toBe(false);
  });

  it('menolak password tanpa angka', () => {
    expect(changeManagedUserPasswordSchema.safeParse({ password: 'BaruSajaTanpaAngka' }).success).toBe(false);
  });
});
