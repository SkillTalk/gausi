import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  { params }: { params: { testId: string } },
) {
  const test = await db.paidTest.findUnique({
    where: { id: params.testId },
    include: {
      questions: { orderBy: { order: 'asc' } },
      submissions: {
        orderBy: { submittedAt: 'desc' },
        take: 50,
        include: { user: { select: { email: true } } },
      },
    },
  });
  if (!test) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ test });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { testId: string } },
) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });

  const data: Record<string, unknown> = {};
  for (const key of ['subject', 'titleHi', 'titleEn', 'descriptionHi', 'descriptionEn'] as const) {
    if (typeof body[key] === 'string') data[key] = body[key];
  }
  if (typeof body.priceRupees === 'number') data.pricePaise = Math.max(100, Math.round(body.priceRupees * 100));
  if (typeof body.durationMinutes === 'number') data.durationMinutes = body.durationMinutes;

  const test = await db.paidTest.update({ where: { id: params.testId }, data });
  return NextResponse.json({ test });
}
