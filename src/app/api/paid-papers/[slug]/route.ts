import { NextRequest, NextResponse } from 'next/server';
import { readStudentSession } from '@/lib/student/auth';
import { getActiveGeneratedAccess } from '@/lib/paid/access';
import { getPublishedGeneratedAccessMeta } from '@/lib/paid/generated-access';
import { seriesNumberForSlug } from '@/lib/paid/paper-series';
import { getPublishedPaidPapers } from '@/lib/test-provider';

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

  let seriesNumber: number | null = null;
  try {
    const siblings = await getPublishedPaidPapers({ exam: 'BPSC TRE 4', category: test.category });
    seriesNumber = seriesNumberForSlug(
      siblings.filter((paper) => paper.paperLevel === test.paperLevel),
      test.slug,
    );
  } catch {
    seriesNumber = null;
  }

  return NextResponse.json({
    test: {
      slug: test.slug,
      subject: test.category,
      titleHi: test.titleHi,
      titleEn: test.titleEn,
      topic: test.topic,
      seriesNumber,
      difficulty: test.difficulty,
      paperLanguage: test.paperLanguage,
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
