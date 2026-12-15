import { describe, expect, it } from 'vitest';
import { interviewCreateSchema } from '../src/modules/interviews/interviews.schema.js';
import { computeObjectionDeadline } from '../src/modules/objections/objections.service.js';

describe('interviewCreateSchema', () => {
  const base = {
    applicationId: 1,
    scheduledAt: '2027-01-05T02:00:00.000Z',
    durationMinutes: 60,
  };

  it('menerima wawancara daring dengan URL pertemuan', () => {
    const result = interviewCreateSchema.safeParse({
      ...base,
      mode: 'online',
      meetingUrl: 'https://meet.example.com/abc',
    });
    expect(result.success).toBe(true);
  });

  it('menolak wawancara daring tanpa URL pertemuan', () => {
    const result = interviewCreateSchema.safeParse({ ...base, mode: 'online' });
    expect(result.success).toBe(false);
  });

  it('menolak wawancara luring tanpa lokasi', () => {
    const result = interviewCreateSchema.safeParse({ ...base, mode: 'onsite' });
    expect(result.success).toBe(false);
  });
});

describe('computeObjectionDeadline', () => {
  it('menambahkan tujuh hari dari tanggal dasar', () => {
    const deadline = computeObjectionDeadline(new Date('2027-01-10T00:00:00.000Z'));
    expect(deadline.toISOString()).toBe('2027-01-17T00:00:00.000Z');
  });
});
