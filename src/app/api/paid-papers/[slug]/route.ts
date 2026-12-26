import { NextRequest, NextResponse } from 'next/server';
import { readStudentSession } from '@/lib/student/auth';
import { getActiveGeneratedAccess } from '@/lib/paid/access';
import { getPublishedGeneratedAccessMeta } from '@/lib/paid/generated-access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } },
) {
  const test = await getPublishedGeneratedAccessMeta({ slug: params.slug });
  if (!test || !test.isPaid) {
    return NextResponse.json({ error: 'Paid paper not found' }, { status: 404 });
  }

  const session = await readStudentSession(req);
  const access = session ? await getActiveGeneratedAccess(session.userId, test.id) : null;

  return NextResponse.json({
    test: {
      slug: test.slug,
      subject: test.category,
      titleHi: test.titleHi,
      titleEn: test.titleEn,
      pricePaise: test.pricePaise,
      priceRupees: test.pricePaise / 100,
      durationMinutes: test.durationMinutes,
      accessDays: test.accessDays,
      questionCount: test.totalQuestions,
      paperFormat: test.paperFormat,
      paperLevel: test.paperLevel,
    },
    signedIn: Boolean(session),
    email: session?.email ?? null,
    hasAccess: Boolean(access),
    expiresAt: access?.expiresAt ?? null,
  });
}
