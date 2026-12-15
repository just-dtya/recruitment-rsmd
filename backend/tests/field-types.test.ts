import { describe, expect, it } from 'vitest';
import { formSchemaSchema } from '../src/modules/forms/forms.schema.js';
import { validateAnswers } from '../src/modules/applications/applications.service.js';

describe('jenis field baru', () => {
  it('menolak field radio tanpa minimal dua opsi', () => {
    const result = formSchemaSchema.safeParse({
      sections: [
        {
          key: 'utama',
          title: 'Utama',
          fields: [{ key: 'jenis_kelamin', label: 'Jenis', type: 'radio', options: ['Satu'] }],
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it('menerima schema dengan email, telepon, dan multi_select', () => {
    const result = formSchemaSchema.safeParse({
      sections: [
        {
          key: 'utama',
          title: 'Utama',
          fields: [
            { key: 'email', label: 'Email', type: 'email', required: true },
            { key: 'telepon', label: 'Telepon', type: 'phone' },
            { key: 'keahlian', label: 'Keahlian', type: 'multi_select', options: ['Excel', 'Data'] },
            { key: 'gaji', label: 'Gaji', type: 'currency' },
          ],
        },
      ],
    });
    expect(result.success).toBe(true);
  });
});

describe('validateAnswers jenis baru', () => {
  const schema = {
    sections: [
      {
        key: 'utama',
        title: 'Utama',
        fields: [
          { key: 'email', label: 'Email', type: 'email' as const, required: true },
          { key: 'telepon', label: 'Telepon', type: 'phone' as const, required: false },
          { key: 'keahlian', label: 'Keahlian', type: 'multi_select' as const, required: true, options: ['Excel', 'Data'] },
          { key: 'gaji', label: 'Gaji', type: 'currency' as const, required: false },
        ],
      },
    ],
  };

  it('lulus untuk jawaban valid', () => {
    const errors = validateAnswers(
      schema,
      { email: 'a@b.co', telepon: '081234567890', keahlian: ['Excel'], gaji: '5000000' },
      new Set(),
    );
    expect(errors).toEqual([]);
  });

  it('menolak email tidak valid dan pilihan ganda tak dikenal', () => {
    const errors = validateAnswers(
      schema,
      { email: 'bukan-email', keahlian: ['Mengemudi'] },
      new Set(),
    );
    expect(errors.map((e) => e.path)).toContain('answers.email');
    expect(errors.map((e) => e.path)).toContain('answers.keahlian');
  });
});
