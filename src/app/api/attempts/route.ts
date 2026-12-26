import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getTestById, getTestForOwnerReview } from '@/lib/test-provider';
import { getPublishedGeneratedAccessMeta, requireGeneratedPaperAccess } from '@/lib/paid/generated-access';
import { isNullableValidOption, recalculate } from '@/lib/exam/server-score';
import type { OptionKey, Question } from '@/types/exam';

export const runtime = 'nodejs';

function attemptReview(attempt: {
  id: string;
  score: number;
  maxScore: number;
  correct: number;
  wrong: number;
  optionE: number;
  unanswered: number;
  attempted: number;
  accuracy: number;
  percentage: number;
  timeUsedSeconds: number;
  answers: unknown;
  topicBreakdown: unknown;
}, questions: Question[], attemptNumber: number) {
  return {
    id: attempt.id,
    attemptNumber,
    result: {
      score: attempt.score,
      maxScore: attempt.maxScore,
      correct: attempt.correct,
      wrong: attempt.wrong,
      optionE: attempt.optionE,
      unanswered: attempt.unanswered,
      attempted: attempt.attempted,
      accuracy: attempt.accuracy,
      percentage: attempt.percentage,
      timeUsedSeconds: attempt.timeUsedSeconds,
      answers: attempt.answers,
      topicBreakdown: attempt.topicBreakdown,
    },
    questions,
  };
}

// ─── POST /api/attempts ───────────────────────────────────────────────────────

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

  // Required field checks
  const required = ['userId', 'testId', 'testSlug', 'language', 'startedAt', 'submittedAt', 'submissionReason', 'answers', 'idempotencyKey'];
  for (const field of required) {
    if (!(field in b)) {
      return NextResponse.json({ error: `Missing field: ${field}` }, { status: 400 });
    }
  }

  if (typeof b.userId !== 'string' || !b.userId) {
    return NextResponse.json({ error: 'Invalid userId' }, { status: 400 });
  }
  if (typeof b.testId !== 'string' || !b.testId) {
    return NextResponse.json({ error: 'Invalid testId' }, { status: 400 });
  }
  if (typeof b.testSlug !== 'string' || !b.testSlug) {
    return NextResponse.json({ error: 'Invalid testSlug' }, { status: 400 });
  }
  if (typeof b.language !== 'string') {
    return NextResponse.json({ error: 'Invalid language' }, { status: 400 });
  }
  if (typeof b.idempotencyKey !== 'string' || b.idempotencyKey.length < 8 || b.idempotencyKey.length > 64) {
    return NextResponse.json({ error: 'Invalid idempotencyKey' }, { status: 400 });
  }

  const startedAt = new Date(b.startedAt as string);
  const submittedAt = new Date(b.submittedAt as string);
  if (isNaN(startedAt.getTime()) || isNaN(submittedAt.getTime())) {
    return NextResponse.json({ error: 'Invalid timestamps' }, { status: 400 });
  }
  if (submittedAt <= startedAt) {
    return NextResponse.json({ error: 'submittedAt must be after startedAt' }, { status: 400 });
  }

  // Validate answers map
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

  const cleanAnswers = answersMap as Record<string, OptionKey | null>;

  // Run all independent DB reads in parallel — saves ~1-2 Neon round-trips per submit.
  const [user, test, existing] = await Promise.all([
    db.user.findUnique({ where: { id: b.userId as string }, select: { id: true } }),
    getTestById(b.testId as string),
    db.testAttempt.findUnique({ where: { idempotencyKey: b.idempotencyKey as string } }),
  ]);

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }
  if (!test) {
    return NextResponse.json({ error: 'Test not found' }, { status: 404 });
  }

  if (existing) {
    if (existing.userId !== b.userId) {
      return NextResponse.json({ error: 'Invalid idempotencyKey' }, { status: 409 });
    }
    const reviewTest = await getTestForOwnerReview(existing.testSlug);
    const attemptNumber = await db.testAttempt.count({
      where: { userId: b.userId as string, testId: existing.testId },
    });
    return NextResponse.json(
      attemptReview(existing, reviewTest?.questions ?? [], attemptNumber),
      { status: 200 },
    );
  }

  const paidMeta = await getPublishedGeneratedAccessMeta({ id: test.id });
  if (paidMeta?.isPaid) {
    const denied = await requireGeneratedPaperAccess(req, paidMeta);
    if (denied) return denied;
  }

  // Server-side score recalculation
  const result = recalculate(test, cleanAnswers, startedAt, submittedAt);
  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: 422 });
  }

  const submissionReason = typeof b.submissionReason === 'string' ? b.submissionReason : 'manual';

  try {
    // Idempotency already checked above via Promise.all — proceed to create.

    const attempt = await db.testAttempt.create({
      data: {
        userId: b.userId as string,
        testId: test.id,
        testSlug: test.slug,
        testTitle: test.title,
        subject: test.subject ?? null,
        topic: test.topicId ?? null,
        language: b.language as string,
        startedAt,
        submittedAt,
        submissionReason,
        timeUsedSeconds: result.timeUsedSeconds,
        score: result.score,
        maxScore: result.maxScore,
        correct: result.correct,
        wrong: result.wrong,
        optionE: result.optionE,
        unanswered: result.unanswered,
        attempted: result.attempted,
        accuracy: result.accuracy,
        percentage: result.percentage,
        answers: result.answers,
        topicBreakdown: result.topicBreakdown,
        idempotencyKey: b.idempotencyKey as string,
      },
    });

    const attemptNumber = await db.testAttempt.count({
      where: { userId: b.userId as string, testId: test.id },
    });

    return NextResponse.json(
      attemptReview(
        { ...attempt, answers: result.answers, topicBreakdown: result.topicBreakdown },
        test.questions,
        attemptNumber,
      ),
      { status: 201 },
    );
  } catch (err) {
    console.error('[POST /api/attempts] DB error', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ─── GET /api/attempts ────────────────────────────────────────────────────────
// Lists attempts for the email-only user id stored by the client.

const ATTEMPTS_MAX_LIMIT = 200;
const ATTEMPTS_DEFAULT_LIMIT = 50;

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId');
  if (!userId) {
    return NextResponse.json({ error: 'userId is required' }, { status: 400 });
  }

  // Optional ?limit=N — prevents unbounded DB reads for users with large histories.
  const limitParam = req.nextUrl.searchParams.get('limit');
  const limit = limitParam
    ? Math.min(Math.max(1, parseInt(limitParam, 10) || ATTEMPTS_DEFAULT_LIMIT), ATTEMPTS_MAX_LIMIT)
    : ATTEMPTS_DEFAULT_LIMIT;

  try {
    const rows = await db.testAttempt.findMany({
      where: { userId },
      orderBy: { submittedAt: 'desc' },
      take: limit,
      select: {
        id: true,
        testId: true,
        testSlug: true,
        testTitle: true,
        subject: true,
        topic: true,
        language: true,
        startedAt: true,
        submittedAt: true,
        submissionReason: true,
        timeUsedSeconds: true,
        score: true,
        maxScore: true,
        correct: true,
        wrong: true,
        optionE: true,
        unanswered: true,
        attempted: true,
        accuracy: true,
        percentage: true,
        topicBreakdown: true,
        createdAt: true,
      },
    });

    // Compute attemptNumber per user+test (1-based, oldest = 1)
    const testCounters: Record<string, number> = {};
    // rows are newest-first; reverse to assign numbers oldest-first
    const withNumbers = [...rows].reverse().map((r) => {
      const key = r.testId;
      testCounters[key] = (testCounters[key] ?? 0) + 1;
      return { ...r, attemptNumber: testCounters[key] };
    });
    // Return newest-first again
    withNumbers.reverse();

    return NextResponse.json(withNumbers, { status: 200 });
  } catch (err) {
    console.error('[GET /api/attempts] DB error', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
