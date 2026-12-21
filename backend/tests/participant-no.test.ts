import { describe, expect, it } from 'vitest';
import { buildParticipantNo } from '../src/modules/applications/applications.service.js';

describe('buildParticipantNo', () => {
  it('hanya menghasilkan angka dari kode formasi', () => {
    expect(buildParticipantNo('RSUD-113-S1-001')).toBe('1131001');
    expect(buildParticipantNo('1-113-3-001')).toBe('11133001');
  });
});
