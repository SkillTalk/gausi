import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { readStudentSession } from '@/lib/student/auth';
import { getActiveAccess, getUserPhone } from '@/lib/paid/access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } },
) {
  const test = await db.paidTest.findUnique({
    where: { slug: params.slug },
    include: { questions: { orderBy: { order: 'asc' } } },
  });

  if (!test || test.status !== 'PUBLISHED') {
    return NextResponse.json({ error: 'Test not found' }, { status: 404 });
  }

  const session = await readStudentSession(req);
  const access = session ? await getActiveAccess(session.userId, test.id) : null;
  const phone = session ? await getUserPhone(session.userId) : null;

  return NextResponse.json({
    test: {
      id: test.id,
      slug: test.slug,
      subject: test.subject,
      titleHi: test.titleHi,
      titleEn: test.titleEn,
      descriptionHi: test.descriptionHi,
      descriptionEn: test.descriptionEn,
      pricePaise: test.pricePaise,
      priceRupees: test.pricePaise / 100,
      durationMinutes: test.durationMinutes,
      accessDays: test.accessDays,
      questionCount: test.questions.length,
    },
    signedIn: Boolean(session),
    email: session?.email ?? null,
    phone,
    hasAccess: Boolean(access),
    expiresAt: access?.expiresAt ?? null,
    questions: access
      ? test.questions.map((q) => ({
          id: q.id,
          order: q.order,
          questionHi: q.questionHi,
          questionEn: q.questionEn,
          maxMarks: q.maxMarks,
        }))
      : [],
  });
}
