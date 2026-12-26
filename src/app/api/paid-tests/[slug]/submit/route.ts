import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isStudentSession, requireStudent } from '@/lib/student/auth';
import { getActiveAccess } from '@/lib/paid/access';
import { evaluatePaidSubmission } from '@/lib/paid/evaluate';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(
  req: NextRequest,
  { params }: { params: { slug: string } },
) {
  const student = await requireStudent(req);
  if (!isStudentSession(student)) return student;

  const test = await db.paidTest.findUnique({
    where: { slug: params.slug },
    include: { questions: { select: { id: true } } },
  });
  if (!test || test.status !== 'PUBLISHED') {
    return NextResponse.json({ error: 'Test not found' }, { status: 404 });
  }

  const access = await getActiveAccess(student.userId, test.id);
  if (!access) {
    return NextResponse.json({ error: 'Purchase this test to submit answers.' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const rawAnswers =
    typeof body === 'object' && body !== null && 'answers' in body
      ? (body as { answers: unknown }).answers
      : null;
  if (typeof rawAnswers !== 'object' || rawAnswers === null || Array.isArray(rawAnswers)) {
    return NextResponse.json({ error: 'answers must be an object' }, { status: 400 });
  }

  const allowed = new Set(test.questions.map((q) => q.id));
  const answers: Record<string, string> = {};
  for (const [qid, value] of Object.entries(rawAnswers as Record<string, unknown>)) {
    if (!allowed.has(qid)) continue;
    if (typeof value !== 'string') {
      return NextResponse.json({ error: 'Each answer must be text.' }, { status: 400 });
    }
    answers[qid] = value.slice(0, 8000);
  }

  const submission = await db.paidSubmission.create({
    data: {
      userId: student.userId,
      paidTestId: test.id,
      answers,
    },
  });

  await evaluatePaidSubmission(submission.id);

  return NextResponse.json({ submissionId: submission.id }, { status: 201 });
}
