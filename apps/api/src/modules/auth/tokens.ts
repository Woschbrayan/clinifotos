import { createHash, randomBytes } from 'node:crypto';

export const REFRESH_COOKIE = 'cf_refresh';

export function generateOpaqueToken() {
  return randomBytes(48).toString('base64url');
}

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}
