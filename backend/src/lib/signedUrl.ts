import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';

const TTL_SECONDS = 5 * 60;

function sign(payload: string): string {
  return createHmac('sha256', env.SESSION_SECRET).update(payload).digest('hex');
}

/** Token akses berkas berumur pendek: "<exp>.<hmac(documentId.exp)>" */
export function createDocumentToken(documentId: number): { token: string; expiresAt: Date } {
  const exp = Math.floor(Date.now() / 1000) + TTL_SECONDS;
  return { token: `${exp}.${sign(`${documentId}.${exp}`)}`, expiresAt: new Date(exp * 1000) };
}

export function verifyDocumentToken(documentId: number, token: string): boolean {
  const [expRaw, signature] = token.split('.');
  const exp = Number(expRaw);
  if (!expRaw || !signature || !Number.isInteger(exp)) return false;
  if (exp < Math.floor(Date.now() / 1000)) return false;
  const expected = Buffer.from(sign(`${documentId}.${exp}`));
  const actual = Buffer.from(signature);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
