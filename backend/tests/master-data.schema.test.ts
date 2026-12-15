import { describe, expect, it } from 'vitest';
import {
  createEmploymentTypeSchema,
  updateEmploymentTypeSchema,
  updatePositionSchema,
} from '../src/modules/master-data/master-data.schema.js';

describe('createEmploymentTypeSchema', () => {
  it('menerima jenis kepegawaian yang valid', () => {
    const result = createEmploymentTypeSchema.parse({ code: 'pppk', name: 'PPPK', sortOrder: 50 });
    expect(result).toEqual({ code: 'pppk', name: 'PPPK', sortOrder: 50 });
  });

  it('memangkas spasi pada kode dan nama', () => {
    const result = createEmploymentTypeSchema.parse({ code: ' pppk ', name: ' PPPK ' });
    expect(result.code).toBe('pppk');
    expect(result.name).toBe('PPPK');
  });

  it('menolak kode kosong', () => {
    expect(createEmploymentTypeSchema.safeParse({ code: '', name: 'PPPK' }).success).toBe(false);
  });

  it('menolak urutan negatif', () => {
    expect(
      createEmploymentTypeSchema.safeParse({ code: 'pppk', name: 'PPPK', sortOrder: -1 }).success,
    ).toBe(false);
  });
});

describe('skema ubah master data', () => {
  it('updateEmploymentTypeSchema mengizinkan perubahan nama saja', () => {
    expect(updateEmploymentTypeSchema.safeParse({ name: 'PPPK Baru' }).success).toBe(true);
  });

  it('updateEmploymentTypeSchema menolak urutan negatif', () => {
    expect(updateEmploymentTypeSchema.safeParse({ sortOrder: -5 }).success).toBe(false);
  });

  it('updatePositionSchema mengizinkan pindah unit kerja saja', () => {
    expect(updatePositionSchema.safeParse({ workUnitId: 2 }).success).toBe(true);
  });
});
