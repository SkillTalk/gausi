import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const runtime = 'nodejs';

export async function POST(
  req: NextRequest,
  { params }: { params: { testId: string } },
) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });

  const questionEn = typeof body.questionEn === 'string' ? body.questionEn.trim() : '';
  const questionHi = typeof body.questionHi === 'string' ? body.questionHi.trim() : questionEn;
  if (!questionEn) {
    return NextResponse.json({ error: 'Question text is required.' }, { status: 400 });
  }

  const last = await db.paidQuestion.findFirst({
    where: { testId: params.testId },
    orderBy: { order: 'desc' },
    select: { order: true },
  });

  const question = await db.paidQuestion.create({
    data: {
      testId: params.testId,
      order: (last?.order ?? 0) + 1,
      questionHi: questionHi || questionEn,
      questionEn,
      modelAnswerHi: typeof body.modelAnswerHi === 'string' ? body.modelAnswerHi : '',
      modelAnswerEn: typeof body.modelAnswerEn === 'string' ? body.modelAnswerEn : '',
      maxMarks: typeof body.maxMarks === 'number' ? body.maxMarks : 10,
    },
  });
  return NextResponse.json({ question }, { status: 201 });
}
