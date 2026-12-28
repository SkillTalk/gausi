import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { db } from '@/lib/db';
import { PAPER_LEVEL_LABELS, PAPER_LEVELS, paidSeriesHref, type PaperLevel } from '@/content/exams/tre4/paper';
import { tre4SubjectSeries, tre4SubjectsByCategory } from '@/content/exams/tre4/subjects';
import { paperSeriesNumber } from '@/lib/paid/paper-series';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Paid TRE 4 Papers',
  description: 'Paid BPSC TRE 4 full papers. 150 questions, 150 marks, 150 minutes.',
  alternates: { canonical: '/paid' },
};

type PaidPaperRow = {
  slug: string;
  category: string;
  titleEn: string;
  topic: string;
  difficulty: string;
  paperLanguage: string | null;
  pricePaise: number;
  durationMinutes: number;
  accessDays: number;
  totalQuestions: number;
  paperLevel: string | null;
  publishedAt: Date | null;
  createdAt: Date;
};

function isPaperLevel(value: string | null): value is PaperLevel {
  return !!value && (PAPER_LEVELS as readonly string[]).includes(value);
}

export default async function PaidCatalogPage() {
  let papers: PaidPaperRow[] = [];
  let legacy: Array<{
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
    papers = await db.generatedTest.findMany({
      where: { status: 'PUBLISHED', isPaid: true },
      orderBy: { publishedAt: 'desc' },
      select: {
        slug: true,
        category: true,
        titleEn: true,
        topic: true,
        difficulty: true,
        paperLanguage: true,
        pricePaise: true,
        durationMinutes: true,
        accessDays: true,
        totalQuestions: true,
        paperLevel: true,
        publishedAt: true,
        createdAt: true,
      },
    });
  } catch {
    papers = [];
  }

  try {
    legacy = await db.paidTest.findMany({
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
    legacy = [];
  }

  const grouped = PAPER_LEVELS.map((level) => {
    const levelPapers = papers.filter((paper) => paper.paperLevel === level);
    const categories = [
      ...tre4SubjectSeries.map((subject) => subject.category),
      ...levelPapers
        .map((paper) => paper.category)
        .filter((category, index, all) => all.indexOf(category) === index),
    ].filter((category, index, all) => all.indexOf(category) === index);

    return {
      level,
      groups: categories
        .map((category) => ({
          category,
          slug: tre4SubjectsByCategory[category]?.slug ?? null,
          paperCount: levelPapers.filter((paper) => paper.category === category).length,
        }))
        .filter((group) => group.paperCount > 0),
    };
  }).filter((level) => level.groups.length > 0);

  const ungrouped = papers.filter((paper) => !isPaperLevel(paper.paperLevel));

  return (
    <div className="container py-10 md:py-14 max-w-3xl mx-auto">
      <h1 className="text-2xl font-extrabold text-slate-900">Paid TRE 4 Papers</h1>
      <p className="text-sm text-slate-500 mt-2">
        Full papers follow the official pattern: 150 questions, 150 marks, 2 hours 30 minutes.
      </p>

      {papers.length === 0 ? (
        <div className="card p-10 mt-8 text-center text-slate-500">
          No paid full papers are published yet.
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {grouped.map((level) => (
            <section key={level.level}>
              <h2 className="text-lg font-bold text-slate-900">{PAPER_LEVEL_LABELS[level.level].en}</h2>
              <div className="mt-4 space-y-4">
                {level.groups.map((group) =>
                  group.slug ? (
                    <Link
                      key={group.category}
                      href={paidSeriesHref(level.level, group.slug) as Route}
                      className="card block p-5 hover:border-brand-200"
                    >
                      <h3 className="text-base font-semibold text-slate-900">{group.category}</h3>
                      <p className="mt-1 text-sm text-slate-500">
                        {group.paperCount} paper{group.paperCount === 1 ? '' : 's'} · Open series
                      </p>
                    </Link>
                  ) : (
                    <div key={group.category} className="card p-5">
                      <h3 className="text-base font-semibold text-slate-900">{group.category}</h3>
                    </div>
                  ),
                )}
              </div>
            </section>
          ))}

          {ungrouped.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-slate-900">Other papers</h2>
              <div className="mt-4 flex flex-col gap-4">
                {ungrouped.map((test) => (
                  <Link key={test.slug} href={`/paid/paper/${test.slug}`} className="card p-5 hover:border-brand-200">
                    <div className="text-xs font-semibold text-brand-700">{test.category}</div>
                    <h3 className="text-lg font-bold text-slate-900 mt-1">
                      {paperSeriesNumber(test.topic) ? `Paper ${paperSeriesNumber(test.topic)}` : test.titleEn}
                    </h3>
                    <p className="text-sm text-slate-500 mt-3">
                      {test.difficulty} • ₹{(test.pricePaise / 100).toFixed(0)} • {test.totalQuestions} questions • {test.durationMinutes} min • {test.accessDays} days access
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {legacy.length > 0 && (
        <div className="mt-12">
          <h2 className="text-lg font-bold text-slate-800">Earlier subjective tests</h2>
          <div className="mt-4 flex flex-col gap-4">
            {legacy.map((test) => (
              <Link key={test.slug} href={`/paid/${test.slug}`} className="card p-5 hover:border-brand-200">
                <div className="text-xs font-semibold text-brand-700">{test.subject}</div>
                <h3 className="text-lg font-bold text-slate-900 mt-1">{test.titleEn}</h3>
                {test.descriptionEn && <p className="text-sm text-slate-600 mt-2">{test.descriptionEn}</p>}
                <p className="text-sm text-slate-500 mt-3">
                  ₹{(test.pricePaise / 100).toFixed(0)} • {test._count.questions} questions • {test.durationMinutes} min • {test.accessDays} days access
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
