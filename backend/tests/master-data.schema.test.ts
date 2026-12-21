import { describe, expect, it } from 'vitest';
import {
  createEducationLevelSchema,
  createEmploymentTypeSchema,
  createPositionSchema,
  formationCodeSettingSchema,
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

describe('createPositionSchema kode jabatan 3 digit', () => {
  const valid = { code: 'ANADAT-01', positionCode: '101', name: 'Analis Data', workUnitId: 1 };

  it('menerima kode 3 digit', () => {
    expect(createPositionSchema.safeParse(valid).success).toBe(true);
  });

  it('menolak kode bukan 3 digit angka', () => {
    expect(createPositionSchema.safeParse({ ...valid, positionCode: '10' }).success).toBe(false);
    expect(createPositionSchema.safeParse({ ...valid, positionCode: '10A' }).success).toBe(false);
    expect(createPositionSchema.safeParse({ ...valid, positionCode: '1011' }).success).toBe(false);
  });
});

describe('createEducationLevelSchema', () => {
  it('menormalisasi kode menjadi huruf besar', () => {
    const result = createEducationLevelSchema.parse({ code: ' s1 ', name: 'Sarjana' });
    expect(result.code).toBe('S1');
  });

  it('menerima kode angka nomor peserta 1-3 digit atau null', () => {
    expect(
      createEducationLevelSchema.parse({ code: 'S1', name: 'Sarjana', participantCode: '3' })
        .participantCode,
    ).toBe('3');
    expect(
      createEducationLevelSchema.parse({ code: 'S1', name: 'Sarjana', participantCode: null })
        .participantCode,
    ).toBeNull();
    expect(
      createEducationLevelSchema.safeParse({ code: 'S1', name: 'Sarjana', participantCode: '1234' })
        .success,
    ).toBe(false);
    expect(
      createEducationLevelSchema.safeParse({ code: 'S1', name: 'Sarjana', participantCode: 'A' })
        .success,
    ).toBe(false);
  });
});

describe('formationCodeSettingSchema', () => {
  it('menormalisasi kode RSUD menjadi huruf besar tanpa simbol', () => {
    const result = formationCodeSettingSchema.parse({ hospitalCode: 'rsud', nextSequence: 5 });
    expect(result.hospitalCode).toBe('RSUD');
    expect(result.nextSequence).toBe(5);
  });

  it('menolak kode RSUD bersimbol dan nomor urut nol', () => {
    expect(formationCodeSettingSchema.safeParse({ hospitalCode: 'RSUD-X', nextSequence: 1 }).success).toBe(false);
    expect(formationCodeSettingSchema.safeParse({ hospitalCode: 'RSUD', nextSequence: 0 }).success).toBe(false);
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
