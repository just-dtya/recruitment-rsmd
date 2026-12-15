import { describe, expect, it } from 'vitest';
import { formSchemaSchema } from '../src/modules/forms/forms.schema.js';
import { validateAnswers } from '../src/modules/applications/applications.service.js';

describe('formSchemaSchema', () => {
  it('menerima schema form yang valid', () => {
    const result = formSchemaSchema.safeParse({
      sections: [
        {
          key: 'data_pribadi',
          title: 'Data Pribadi',
          fields: [{ key: 'nama_lengkap', label: 'Nama Lengkap', type: 'text', required: true }],
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('menolak kunci field yang dipakai ulang', () => {
    const result = formSchemaSchema.safeParse({
      sections: [
        {
          key: 'data_pribadi',
          title: 'Data Pribadi',
          fields: [
            { key: 'alamat', label: 'Alamat', type: 'text' },
            { key: 'alamat', label: 'Alamat Lainnya', type: 'text' },
          ],
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it('menolak field pilihan dengan kurang dari dua opsi', () => {
    const result = formSchemaSchema.safeParse({
      sections: [
        {
          key: 'data_pribadi',
          title: 'Data Pribadi',
          fields: [{ key: 'pendidikan', label: 'Pendidikan', type: 'select', options: ['S1'] }],
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe('validateAnswers', () => {
  const schema = {
    sections: [
      {
        key: 'data_pribadi',
        title: 'Data Pribadi',
        fields: [
          { key: 'nama_lengkap', label: 'Nama Lengkap', type: 'text' as const, required: true },
          { key: 'pengalaman', label: 'Pengalaman (tahun)', type: 'number' as const, required: false },
          { key: 'pendidikan', label: 'Pendidikan', type: 'select' as const, required: true, options: ['S1', 'S2'] },
          { key: 'ijazah', label: 'Ijazah', type: 'file' as const, required: true },
        ],
      },
    ],
  };

  it('lulus bila jawaban lengkap dan berkas terunggah', () => {
    const errors = validateAnswers(
      schema,
      { nama_lengkap: 'Budi', pengalaman: '2', pendidikan: 'S1' },
      new Set(['ijazah']),
    );
    expect(errors).toEqual([]);
  });

  it('menandai field wajib yang kosong', () => {
    const errors = validateAnswers(schema, { pendidikan: 'S1' }, new Set(['ijazah']));
    expect(errors.map((e) => e.path)).toContain('answers.nama_lengkap');
  });

  it('menandai pilihan yang tidak dikenal', () => {
    const errors = validateAnswers(
      schema,
      { nama_lengkap: 'Budi', pendidikan: 'S3' },
      new Set(['ijazah']),
    );
    expect(errors.some((e) => e.path === 'answers.pendidikan')).toBe(true);
  });

  it('menandai berkas wajib yang belum diunggah', () => {
    const errors = validateAnswers(
      schema,
      { nama_lengkap: 'Budi', pendidikan: 'S1' },
      new Set(),
    );
    expect(errors.some((e) => e.path === 'answers.ijazah')).toBe(true);
  });
});
