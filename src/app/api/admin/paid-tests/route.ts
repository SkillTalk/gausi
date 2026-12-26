import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { slugify } from '@/lib/paid/access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const tests = await db.paidTest.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      _count: { select: { questions: true, submissions: true, access: true } },
    },
  });
  return NextResponse.json({ tests });
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  if (typeof body !== 'object' || body === null) {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }
  const b = body as Record<string, unknown>;
  const subject = typeof b.subject === 'string' ? b.subject.trim() : '';
  const titleEn = typeof b.titleEn === 'string' ? b.titleEn.trim() : '';
  const titleHi = typeof b.titleHi === 'string' ? b.titleHi.trim() : titleEn;
  if (!subject || !titleEn) {
    return NextResponse.json({ error: 'Subject and English title are required.' }, { status: 400 });
  }

  const base = slugify(`${subject}-${titleEn}`) || `paid-${Date.now()}`;
  let slug = base;
  let n = 2;
  while (await db.paidTest.findUnique({ where: { slug } })) {
    slug = `${base}-${n++}`;
  }

  const priceRupees = typeof b.priceRupees === 'number' ? b.priceRupees : 9;
  const test = await db.paidTest.create({
    data: {
      slug,
      subject,
      titleHi: titleHi || titleEn,
      titleEn,
      descriptionHi: typeof b.descriptionHi === 'string' ? b.descriptionHi : '',
      descriptionEn: typeof b.descriptionEn === 'string' ? b.descriptionEn : '',
      pricePaise: Math.max(100, Math.round(priceRupees * 100)),
      durationMinutes: typeof b.durationMinutes === 'number' ? b.durationMinutes : 60,
      accessDays: 30,
    },
  });
  return NextResponse.json({ test }, { status: 201 });
}
