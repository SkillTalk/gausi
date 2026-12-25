/**
 * Student session cookie.
 *
 * Issued only after a one-time email code is verified.
 * Payload: { sub, email, iat, exp, v }. HttpOnly, so client scripts cannot
 * read the user id and replay it against the attempts API.
 *
 * Secret: STUDENT_SESSION_SECRET, or ADMIN_SESSION_SECRET when that is unset,
 * so an existing deployment keeps working.
 */

import { NextRequest, NextResponse } from 'next/server';

export const STUDENT_COOKIE_NAME = 'gausi_student_session';
const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

export type StudentSession = { userId: string; email: string };

type Payload = { sub: string; email: string; iat: number; exp: number; v: number };

function base64urlEncode(data: string): string {
  return btoa(data).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function base64urlDecode(data: string): string {
  const padded = data + '='.repeat((4 - (data.length % 4)) % 4);
  return atob(padded.replace(/-/g, '+').replace(/_/g, '/'));
}

function hexToBytes(hex: string): Uint8Array {
  const pairs = hex.match(/.{1,2}/g) ?? [];
  return new Uint8Array(pairs.map((b) => parseInt(b, 16)));
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

async function hmacSign(payload: string, secret: string): Promise<string> {
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return bytesToHex(new Uint8Array(sig));
}

async function hmacVerify(payload: string, sigHex: string, secret: string): Promise<boolean> {
  const key = await importHmacKey(secret);
  return crypto.subtle.verify('HMAC', key, hexToBytes(sigHex), new TextEncoder().encode(payload));
}

export function getStudentSecret(): string {
  const secret = process.env.STUDENT_SESSION_SECRET || process.env.ADMIN_SESSION_SECRET;
  if (!secret) {
    throw new Error('STUDENT_SESSION_SECRET is not configured. Student login is blocked.');
  }
  return secret;
}

export async function createStudentSessionToken(user: StudentSession): Promise<string> {
  const secret = getStudentSecret();
  const now = Date.now();
  const payload: Payload = {
    sub: user.userId,
    email: user.email,
    iat: now,
    exp: now + SESSION_DURATION_MS,
    v: 1,
  };
  const encoded = base64urlEncode(JSON.stringify(payload));
  const sig = await hmacSign(encoded, secret);
  return `${encoded}.${sig}`;
}

export async function verifyStudentSessionToken(token: string): Promise<StudentSession | null> {
  try {
    const secret = getStudentSecret();
    const dotIdx = token.indexOf('.');
    if (dotIdx === -1) return null;
    const encoded = token.slice(0, dotIdx);
    const sigHex = token.slice(dotIdx + 1);
    const valid = await hmacVerify(encoded, sigHex, secret);
    if (!valid) return null;
    const payload = JSON.parse(base64urlDecode(encoded)) as Payload;
    if (payload.v !== 1) return null;
    if (Date.now() > payload.exp) return null;
    if (typeof payload.sub !== 'string' || typeof payload.email !== 'string') return null;
    return { userId: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

export async function readStudentSession(req: NextRequest): Promise<StudentSession | null> {
  const token = req.cookies.get(STUDENT_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyStudentSessionToken(token);
}

function cookieBase(value: string, maxAge: number) {
  return {
    name: STUDENT_COOKIE_NAME,
    value,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}

export function studentSessionCookie(token: string) {
  return cookieBase(token, SESSION_DURATION_MS / 1000);
}

export function clearStudentCookie() {
  return cookieBase('', 0);
}

export function isStudentSession(
  value: StudentSession | NextResponse,
): value is StudentSession {
  return !(value instanceof NextResponse);
}

/** 401 response when the request has no verified student cookie. */
export async function requireStudent(
  req: NextRequest,
): Promise<StudentSession | NextResponse> {
  const session = await readStudentSession(req);
  if (!session) {
    return NextResponse.json(
      { error: 'Sign in with the code sent to your email.' },
      { status: 401 },
    );
  }
  return session;
}
