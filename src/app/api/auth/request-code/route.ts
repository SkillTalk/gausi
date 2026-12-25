/**
 * POST /api/auth/request-code
 * Body: { email }
 *
 * Sends a 6-digit login code. Does not create a user and does not reveal
 * whether the address already has history.
 *
 * SMTP (production): EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASS, EMAIL_FROM.
 * Without SMTP, development logs the code. Production returns 503.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { sendLoginCode } from '@/lib/email';
import { parseEmail } from '@/lib/user-identity';
import { getStudentSecret } from '@/lib/student/auth';
import {
  OTP_MAX_SENDS_PER_WINDOW,
  OTP_MIN_INTERVAL_MS,
  OTP_TTL_MS,
  OTP_WINDOW_MS,
  generateLoginCode,
  hashLoginCode,
} from '@/lib/student/otp';

export async function POST(req: NextRequest) {
  let secret: string;
  try {
    secret = getStudentSecret();
  } catch {
    return NextResponse.json({ error: 'Student login is not configured.' }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const raw = typeof body === 'object' && body !== null && 'email' in body
    ? (body as { email: unknown }).email
    : '';
  if (typeof raw !== 'string') {
    return NextResponse.json({ error: 'email is required' }, { status: 400 });
  }
  const email = parseEmail(raw);
  if (!email) {
    return NextResponse.json({ error: 'Invalid email format' }, { status: 422 });
  }

  const since = new Date(Date.now() - OTP_WINDOW_MS);
  const recent = await db.emailLoginCode.findMany({
    where: { email, createdAt: { gte: since } },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  });

  if (recent.length >= OTP_MAX_SENDS_PER_WINDOW) {
    return NextResponse.json(
      { error: 'Too many codes requested. Try again in a few minutes.' },
      { status: 429 },
    );
  }
  const latest = recent[0];
  if (latest && Date.now() - latest.createdAt.getTime() < OTP_MIN_INTERVAL_MS) {
    return NextResponse.json(
      { error: 'A code was just sent. Wait a minute before requesting another.' },
      { status: 429 },
    );
  }

  const code = generateLoginCode();
  const created = await db.emailLoginCode.create({
    data: {
      email,
      codeHash: hashLoginCode(email, code, secret),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    },
  });

  let delivery: Awaited<ReturnType<typeof sendLoginCode>>;
  try {
    delivery = await sendLoginCode(email, code);
  } catch (err) {
    console.error('[AUTH] Failed to send login code:', err instanceof Error ? err.message : err);
    await db.emailLoginCode.delete({ where: { id: created.id } }).catch(() => {});
    return NextResponse.json({ error: 'Could not send the login code.' }, { status: 502 });
  }
  if (delivery === 'unconfigured') {
    await db.emailLoginCode.delete({ where: { id: created.id } }).catch(() => {});
    return NextResponse.json(
      { error: 'Email login is not configured.' },
      { status: 503 },
    );
  }

  await db.emailLoginCode.deleteMany({
    where: { email, createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
  });

  return NextResponse.json({ ok: true });
}
