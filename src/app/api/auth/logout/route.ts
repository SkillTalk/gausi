/** POST /api/auth/logout — clears the student session cookie. */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { clearStudentCookie } from '@/lib/student/auth';

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(clearStudentCookie());
  return response;
}
