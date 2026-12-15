import { describe, expect, it } from 'vitest';
import { vacancyCreateSchema, vacancyUpdateSchema } from '../src/modules/vacancies/vacancies.schema.js';

const valid = {
  title: 'Analis Data',
  positionId: 1,
  description: 'Menganalisis data penerimaan pegawai instansi.',
  employmentType: 'tetap',
  quota: 3,
  location: 'Jakarta',
  openedAt: '2026-12-20T00:00:00.000Z',
  closedAt: '2027-01-10T00:00:00.000Z',
};

describe('vacancyCreateSchema', () => {
  it('menerima data lowongan yang valid', () => {
    expect(vacancyCreateSchema.safeParse(valid).success).toBe(true);
  });

  it('menolak tanggal tutup sebelum tanggal buka', () => {
    const result = vacancyCreateSchema.safeParse({ ...valid, closedAt: valid.openedAt });
    expect(result.success).toBe(false);
  });

  it('menolak kuota nol', () => {
    expect(vacancyCreateSchema.safeParse({ ...valid, quota: 0 }).success).toBe(false);
  });
});

describe('vacancyUpdateSchema', () => {
  it('mengizinkan perubahan parsial', () => {
    expect(vacancyUpdateSchema.safeParse({ title: 'Analis Data Senior' }).success).toBe(true);
  });

  it('menolak rentang tanggal yang terbalik bila keduanya dikirim', () => {
    const result = vacancyUpdateSchema.safeParse({
      openedAt: valid.closedAt,
      closedAt: valid.openedAt,
    });
    expect(result.success).toBe(false);
  });
});
