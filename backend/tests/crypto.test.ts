import { describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret } from '../src/lib/crypto.js';

describe('crypto', () => {
  it('mengenkripsi dan mendekripsi rahasia', () => {
    const secret = 'JBSWY3DPEHPK3PXP';
    const encrypted = encryptSecret(secret);

    expect(encrypted).not.toContain(secret);
    expect(encrypted.startsWith('v1.')).toBe(true);
    expect(decryptSecret(encrypted)).toBe(secret);
  });

  it('menghasilkan ciphertext berbeda untuk rahasia yang sama', () => {
    expect(encryptSecret('sama')).not.toBe(encryptSecret('sama'));
  });

  it('menolak payload yang diubah', () => {
    const encrypted = encryptSecret('rahasia');
    const tampered = `${encrypted.slice(0, -2)}aa`;

    expect(() => decryptSecret(tampered)).toThrow('Data terenkripsi tidak valid.');
  });

  it('menolak format yang tidak dikenal', () => {
    expect(() => decryptSecret('bukan-format')).toThrow('Data terenkripsi tidak valid.');
  });
});
