/**
 * POST /api/auth/verify-code
 * Body: { email, code }
 *
 * On success, sets the HttpOnly student session cookie and returns { email, userId }.
 * The user id in the body is for display. Attempt routes read the cookie, not this field.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { parseEmail } from '@/lib/user-identity';
import {
  createStudentSessionToken,
  getStudentSecret,
  studentSessionCookie,
} from '@/lib/student/auth';
import { OTP_MAX_ATTEMPTS, hashLoginCode, loginCodesMatch } from '@/lib/student/otp';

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

  if (typeof body !== 'object' || body === null) {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }
  const record = body as Record<string, unknown>;
  if (typeof record.email !== 'string' || typeof record.code !== 'string') {
    return NextResponse.json({ error: 'email and code are required' }, { status: 400 });
  }

  const email = parseEmail(record.email);
  const code = record.code.trim();
  if (!email || !/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: 'Invalid email or code.' }, { status: 401 });
  }

  const loginCode = await db.emailLoginCode.findFirst({
    where: { email, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  });

  if (!loginCode) {
    return NextResponse.json({ error: 'Invalid email or code.' }, { status: 401 });
  }

  const updated = await db.emailLoginCode.update({
    where: { id: loginCode.id },
    data: { attempts: { increment: 1 } },
  });

  if (updated.attempts > OTP_MAX_ATTEMPTS) {
    return NextResponse.json(
      { error: 'Too many attempts. Request a new code.' },
      { status: 401 },
    );
  }

  const submittedHash = hashLoginCode(email, code, secret);
  if (!loginCodesMatch(loginCode.codeHash, submittedHash)) {
    return NextResponse.json({ error: 'Invalid email or code.' }, { status: 401 });
  }

  await db.emailLoginCode.update({
    where: { id: loginCode.id },
    data: { consumedAt: new Date() },
  });

  const user = await db.user.upsert({
    where: { email },
    update: {},
    create: { email },
    select: { id: true, email: true },
  });

  let token: string;
  try {
    token = await createStudentSessionToken({ userId: user.id, email: user.email });
  } catch {
    return NextResponse.json({ error: 'Session configuration error.' }, { status: 503 });
  }

  const response = NextResponse.json({ email: user.email, userId: user.id });
  response.cookies.set(studentSessionCookie(token));
  return response;
}
