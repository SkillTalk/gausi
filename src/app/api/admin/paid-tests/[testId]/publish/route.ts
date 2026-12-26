import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const runtime = 'nodejs';

export async function POST(
  _req: NextRequest,
  { params }: { params: { testId: string } },
) {
  const count = await db.paidQuestion.count({ where: { testId: params.testId } });
  if (count < 1) {
    return NextResponse.json({ error: 'Add at least one question before publishing.' }, { status: 400 });
  }
  const test = await db.paidTest.update({
    where: { id: params.testId },
    data: { status: 'PUBLISHED', publishedAt: new Date() },
  });
  return NextResponse.json({ test });
}
