/** GET /api/auth/session — current verified student, or { user: null }. */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { readStudentSession } from '@/lib/student/auth';

export async function GET(req: NextRequest) {
  const session = await readStudentSession(req);
  if (!session) return NextResponse.json({ user: null });
  return NextResponse.json({ user: { userId: session.userId, email: session.email } });
}
