import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const tests = await db.paidTest.findMany({
    where: { status: 'PUBLISHED' },
    orderBy: { publishedAt: 'desc' },
    select: {
      id: true,
      slug: true,
      subject: true,
      titleHi: true,
      titleEn: true,
      descriptionEn: true,
      pricePaise: true,
      durationMinutes: true,
      accessDays: true,
      _count: { select: { questions: true } },
    },
  });

  return NextResponse.json({
    tests: tests.map((test) => ({
      ...test,
      questionCount: test._count.questions,
      priceRupees: test.pricePaise / 100,
    })),
  });
}
