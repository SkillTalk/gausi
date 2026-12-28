import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { readStudentSession } from '@/lib/student/auth';
import { getActiveGeneratedAccess } from '@/lib/paid/access';

export async function getPublishedGeneratedAccessMeta(opts: { slug?: string; id?: string }) {
  return db.generatedTest.findFirst({
    where: {
      status: 'PUBLISHED',
      ...(opts.slug ? { slug: opts.slug } : {}),
      ...(opts.id ? { id: opts.id } : {}),
    },
    select: {
      id: true,
      slug: true,
      isPaid: true,
      pricePaise: true,
      accessDays: true,
      titleEn: true,
      titleHi: true,
      category: true,
      topic: true,
      difficulty: true,
      paperLanguage: true,
      totalQuestions: true,
      durationMinutes: true,
      paperFormat: true,
      paperLevel: true,
    },
  });
}

/** 401/402 when a paid generated paper is requested without a valid unlock. */
export async function requireGeneratedPaperAccess(
  req: NextRequest,
  test: { id: string; isPaid: boolean },
): Promise<NextResponse | null> {
  if (!test.isPaid) return null;

  const session = await readStudentSession(req);
  if (!session) {
    return NextResponse.json(
      { error: 'Sign in and unlock this paid paper to continue.', paid: true },
      { status: 401 },
    );
  }

  const access = await getActiveGeneratedAccess(session.userId, test.id);
  if (!access) {
    return NextResponse.json(
      { error: 'This paper is locked. Complete payment to start.', paid: true },
      { status: 402 },
    );
  }

  return null;
}
