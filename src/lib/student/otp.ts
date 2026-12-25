import { createHmac, randomInt, timingSafeEqual } from 'crypto';

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_SENDS_PER_WINDOW = 5;
export const OTP_WINDOW_MS = 15 * 60 * 1000;
export const OTP_MIN_INTERVAL_MS = 60 * 1000;

export function generateLoginCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function hashLoginCode(email: string, code: string, secret: string): string {
  return createHmac('sha256', secret).update(`${email}:${code}`).digest('hex');
}

export function loginCodesMatch(storedHash: string, submittedHash: string): boolean {
  const a = Buffer.from(storedHash);
  const b = Buffer.from(submittedHash);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
