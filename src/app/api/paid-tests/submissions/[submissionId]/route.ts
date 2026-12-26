import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isStudentSession, requireStudent } from '@/lib/student/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { submissionId: string } },
) {
  const student = await requireStudent(req);
  if (!isStudentSession(student)) return student;

  const submission = await db.paidSubmission.findUnique({
    where: { id: params.submissionId },
    include: {
      paidTest: {
        select: {
          slug: true,
          titleEn: true,
          titleHi: true,
          questions: { orderBy: { order: 'asc' } },
        },
      },
    },
  });

  if (!submission || submission.userId !== student.userId) {
    return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
  }

  return NextResponse.json({
    id: submission.id,
    status: submission.status,
    submittedAt: submission.submittedAt,
    answers: submission.answers,
    aiFeedback: submission.aiFeedback,
    adminMarks: submission.adminMarks,
    adminFeedback: submission.adminFeedback,
    test: {
      slug: submission.paidTest.slug,
      titleEn: submission.paidTest.titleEn,
      titleHi: submission.paidTest.titleHi,
      questions: submission.paidTest.questions.map((q) => ({
        id: q.id,
        order: q.order,
        questionHi: q.questionHi,
        questionEn: q.questionEn,
        maxMarks: q.maxMarks,
        modelAnswerHi: submission.status === 'SUBMITTED' ? '' : q.modelAnswerHi,
        modelAnswerEn: submission.status === 'SUBMITTED' ? '' : q.modelAnswerEn,
      })),
    },
  });
}
