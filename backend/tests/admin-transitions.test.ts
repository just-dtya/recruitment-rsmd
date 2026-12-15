import { describe, expect, it } from 'vitest';
import { allowedNextStatuses } from '../src/modules/admin-applications/admin-applications.service.js';

describe('allowedNextStatuses', () => {
  it('mengizinkan submitted hanya ke administrasi', () => {
    expect(allowedNextStatuses('SUBMITTED')).toEqual(['ADMINISTRATION']);
  });

  it('mengizinkan jalur administrasi langsung ke HRD', () => {
    expect(allowedNextStatuses('ADMINISTRATION')).toEqual(['HR_REVIEW']);
  });

  it('mengizinkan keputusan dari HR/review, wawancara, dan pengumuman', () => {
    expect(allowedNextStatuses('HR_REVIEW')).toContain('INTERVIEW');
    expect(allowedNextStatuses('INTERVIEW')).toContain('REJECTED');
    expect(allowedNextStatuses('ANNOUNCEMENT')).toContain('ACCEPTED');
  });

  it('tidak mengizinkan transisi dari status final atau draft', () => {
    expect(allowedNextStatuses('ACCEPTED')).toEqual([]);
    expect(allowedNextStatuses('REJECTED')).toEqual([]);
    expect(allowedNextStatuses('DRAFT')).toEqual([]);
  });
});
