/**
 * POST /api/score
 *
 * Scores a submitted paper on the server and returns totals only.
 * The answer key is not included. Signed-in students should use
 * POST /api/attempts, which saves history and returns the review.
 */
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { getTestById } from '@/lib/test-provider';
import { getPublishedGeneratedAccessMeta, requireGeneratedPaperAccess } from '@/lib/paid/generated-access';
import {
  isNullableValidOption,
  recalculate,
  toGuestScore,
} from '@/lib/exam/server-score';
import type { OptionKey } from '@/types/exam';

export async function POST(req: NextRequest) {
  const contentLength = req.headers.get('content-length');
  if (contentLength && parseInt(contentLength, 10) > 32_768) {
    return NextResponse.json({ error: 'Request too large' }, { status: 413 });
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

  const b = body as Record<string, unknown>;
  if (typeof b.testId !== 'string' || !b.testId) {
    return NextResponse.json({ error: 'Invalid testId' }, { status: 400 });
  }

  const startedAt = new Date(b.startedAt as string);
  const submittedAt = new Date(b.submittedAt as string);
  if (isNaN(startedAt.getTime()) || isNaN(submittedAt.getTime())) {
    return NextResponse.json({ error: 'Invalid timestamps' }, { status: 400 });
  }
  if (submittedAt <= startedAt) {
    return NextResponse.json({ error: 'submittedAt must be after startedAt' }, { status: 400 });
  }

  const rawAnswers = b.answers;
  if (typeof rawAnswers !== 'object' || rawAnswers === null || Array.isArray(rawAnswers)) {
    return NextResponse.json({ error: 'answers must be an object' }, { status: 400 });
  }
  const answersMap = rawAnswers as Record<string, unknown>;
  for (const [qid, opt] of Object.entries(answersMap)) {
    if (typeof qid !== 'string') return NextResponse.json({ error: 'Invalid question ID' }, { status: 400 });
    if (!isNullableValidOption(opt)) {
      return NextResponse.json({ error: `Invalid option for ${qid}: ${String(opt)}` }, { status: 400 });
    }
  }

  const test = await getTestById(b.testId);
  if (!test) {
    return NextResponse.json({ error: 'Test not found' }, { status: 404 });
  }

  const paidMeta = await getPublishedGeneratedAccessMeta({ id: test.id });
  if (paidMeta?.isPaid) {
    const denied = await requireGeneratedPaperAccess(req, paidMeta);
    if (denied) return denied;
  }

  const result = recalculate(
    test,
    answersMap as Record<string, OptionKey | null>,
    startedAt,
    submittedAt,
  );
  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: 422 });
  }

  return NextResponse.json({ result: toGuestScore(result) }, { status: 200 });
}
