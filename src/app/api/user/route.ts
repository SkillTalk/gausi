import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Unauthenticated email upsert is closed.
 * Students sign in with POST /api/auth/request-code and /api/auth/verify-code.
 */
export async function POST() {
  return NextResponse.json(
    { error: 'Sign in with the code sent to your email.' },
    { status: 410 },
  );
}
