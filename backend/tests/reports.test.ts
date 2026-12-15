import { describe, expect, it } from 'vitest';
import {
  buildApplicationsCsv,
  computeFunnel,
} from '../src/modules/reports/reports.service.js';

describe('computeFunnel', () => {
  it('menghitung persentase terhadap total', () => {
    const rows = computeFunnel({ DRAFT: 1, SUBMITTED: 3 });
    expect(rows.find((r) => r.status === 'SUBMITTED')).toMatchObject({
      count: 3,
      percentOfTotal: 75,
    });
    expect(rows.find((r) => r.status === 'DRAFT')?.percentOfTotal).toBe(25);
  });

  it('mengembalikan nol semua untuk data kosong', () => {
    const rows = computeFunnel({});
    expect(rows.every((r) => r.count === 0 && r.percentOfTotal === 0)).toBe(true);
  });
});

describe('buildApplicationsCsv', () => {
  it('menulis header dan meng-escape koma pada nilai', () => {
    const csv = buildApplicationsCsv([
      {
        code: 'APP-2026-TEST',
        applicantName: 'Budi, S.',
        applicantEmail: 'budi@example.com',
        vacancyTitle: 'Analis Data',
        status: 'SUBMITTED',
        createdAt: new Date('2026-12-01T00:00:00.000Z'),
        submittedAt: null,
      },
    ]);
    const lines = csv.trimEnd().split('\n');
    expect(lines[0]).toContain('Kode,Nama Pelamar');
    expect(lines[1]).toContain('"Budi, S."');
    expect(lines[1]).toContain('APP-2026-TEST');
  });
});
