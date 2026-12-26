import type { Metadata } from 'next';
import Link from 'next/link';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Paid Subjective Tests',
  description: 'Paid subjective tests for government exam preparation. ₹9 per test, 30 days access.',
  alternates: { canonical: '/paid' },
};

export default async function PaidCatalogPage() {
  let tests: Array<{
    slug: string;
    subject: string;
    titleEn: string;
    descriptionEn: string;
    pricePaise: number;
    durationMinutes: number;
    accessDays: number;
    _count: { questions: number };
  }> = [];

  try {
    tests = await db.paidTest.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { publishedAt: 'desc' },
      select: {
        slug: true,
        subject: true,
        titleEn: true,
        descriptionEn: true,
        pricePaise: true,
        durationMinutes: true,
        accessDays: true,
        _count: { select: { questions: true } },
      },
    });
  } catch {
    tests = [];
  }

  return (
    <div className="container py-10 md:py-14 max-w-3xl mx-auto">
      <h1 className="text-2xl font-extrabold text-slate-900">Paid Subjective Tests</h1>
      <p className="text-sm text-slate-500 mt-2">
        Typed answers, AI feedback, and admin review. Each test is ₹9 with 30 days of access.
      </p>

      {tests.length === 0 ? (
        <div className="card p-10 mt-8 text-center text-slate-500">
          No paid tests are published yet.
        </div>
      ) : (
        <div className="mt-8 flex flex-col gap-4">
          {tests.map((test) => (
            <Link key={test.slug} href={`/paid/${test.slug}`} className="card p-5 hover:border-brand-200">
              <div className="text-xs font-semibold text-brand-700">{test.subject}</div>
              <h2 className="text-lg font-bold text-slate-900 mt-1">{test.titleEn}</h2>
              {test.descriptionEn && <p className="text-sm text-slate-600 mt-2">{test.descriptionEn}</p>}
              <p className="text-sm text-slate-500 mt-3">
                ₹{(test.pricePaise / 100).toFixed(0)} • {test._count.questions} questions • {test.durationMinutes} min • {test.accessDays} days access
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
