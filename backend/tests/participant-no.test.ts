import { describe, expect, it } from 'vitest';
import { buildParticipantNo } from '../src/modules/applications/applications.service.js';

describe('buildParticipantNo', () => {
  it('hanya menghasilkan angka dari kode formasi', () => {
    expect(buildParticipantNo('RSUD-113-S1-001')).toBe('1131001');
    expect(buildParticipantNo('1-113-3-001')).toBe('11133001');
  });

  it('tetap menyertakan digit pendidikan walau kode pendidikan tidak berangka', () => {
    expect(buildParticipantNo('1-113-SMA-001', 'SMA', 5)).toBe('11135001');
    expect(buildParticipantNo('1-113-D3-001', 'D3', 2)).toBe('11133001');
  });
});
