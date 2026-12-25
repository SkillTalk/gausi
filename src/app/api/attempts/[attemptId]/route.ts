import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getTestForOwnerReview } from '@/lib/test-provider';
import { isStudentSession, requireStudent } from '@/lib/student/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/attempts/[attemptId]
 * Returns one attempt plus the question text and answer key.
 * Only the student who submitted it can read it.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { attemptId: string } }
) {
  const student = await requireStudent(req);
  if (!isStudentSession(student)) return student;

  const { attemptId } = params;
  if (!attemptId) {
    return NextResponse.json({ error: 'attemptId is required' }, { status: 400 });
  }

  try {
    const attempt = await db.testAttempt.findUnique({
      where: { id: attemptId },
    });

    if (!attempt || attempt.userId !== student.userId) {
      return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    }

    const [reviewTest, earlier] = await Promise.all([
      getTestForOwnerReview(attempt.testSlug),
      db.testAttempt.count({
        where: {
          userId: student.userId,
          testId: attempt.testId,
          submittedAt: { lte: attempt.submittedAt },
        },
      }),
    ]);

    return NextResponse.json(
      {
        ...attempt,
        attemptNumber: earlier,
        questions: reviewTest?.questions ?? [],
      },
      { status: 200 },
    );
  } catch (err) {
    console.error('[GET /api/attempts/[id]] DB error', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
