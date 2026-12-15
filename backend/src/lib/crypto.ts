import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

const ALGORITHM = 'aes-256-gcm';
const VERSION = 'v1';
const key = createHash('sha256').update(env.ENCRYPTION_KEY).digest();

/**
 * Enkripsi rahasia at-rest (mis. secret TOTP) dengan AES-256-GCM.
 * Format: v1.<iv>.<tag>.<ciphertext>, semua base64url.
 */
export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [VERSION, iv.toString('base64url'), tag.toString('base64url'), ciphertext.toString('base64url')].join(
    '.',
  );
}

export function decryptSecret(payload: string): string {
  const [version, ivB64, tagB64, ciphertextB64] = payload.split('.');

  if (version !== VERSION || !ivB64 || !tagB64 || !ciphertextB64) {
    throw new AppError(500, 'CRYPTO_INVALID', 'Data terenkripsi tidak valid.');
  }

  try {
    const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(ivB64, 'base64url'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertextB64, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    throw new AppError(500, 'CRYPTO_INVALID', 'Data terenkripsi tidak valid.');
  }
}
