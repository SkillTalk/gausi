import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { db } from '@/lib/db';
import { PAPER_LEVEL_LABELS, PAPER_LEVELS, paidSeriesHref, type PaperLevel } from '@/content/exams/tre4/paper';
import { tre4SubjectSeries, tre4SubjectsByCategory } from '@/content/exams/tre4/subjects';
import { seriesPaperName, withSeriesNumbersByLevel } from '@/lib/paid/paper-series';
import { getPublishedPaidPapers } from '@/lib/test-provider';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'BPSC TRE 4 Paid Full Papers',
  description:
    'Paid BPSC TRE 4 full papers for Class 1–5, 6–8, 9–10 and 11–12. 150 questions, 150 marks, 150 minutes. Hindi and English.',
  alternates: { canonical: '/paid' },
};

function isPaperLevel(value: string | null): value is PaperLevel {
  return !!value && (PAPER_LEVELS as readonly string[]).includes(value);
}

export default async function PaidCatalogPage() {
  let papers: Awaited<ReturnType<typeof getPublishedPaidPapers>> = [];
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
    papers = await getPublishedPaidPapers({ exam: 'BPSC TRE 4' });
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
        .map((paper) => paper.subject)
        .filter((category, index, all) => all.indexOf(category) === index),
    ].filter((category, index, all) => all.indexOf(category) === index);

    return {
      level,
      groups: categories
        .map((category) => {
          const groupPapers = levelPapers.filter((paper) => paper.subject === category);
          const minPrice = groupPapers.length
            ? Math.min(...groupPapers.map((paper) => paper.pricePaise))
            : 0;
          return {
            category,
            slug: tre4SubjectsByCategory[category]?.slug ?? null,
            labelHi: tre4SubjectsByCategory[category]?.labelHi ?? category,
            paperCount: groupPapers.length,
            minPrice,
          };
        })
        .filter((group) => group.paperCount > 0),
    };
  }).filter((level) => level.groups.length > 0);

  const ungrouped = withSeriesNumbersByLevel(papers.filter((paper) => !isPaperLevel(paper.paperLevel)));

  return (
    <div className="container py-10 md:py-14 max-w-3xl mx-auto">
      <h1 className="text-2xl font-extrabold text-slate-900">BPSC TRE 4 Paid Full Papers</h1>
      <p className="text-sm text-slate-600 mt-2">
        Class-wise and subject-wise full papers on the official pattern: 150 questions, 150 marks, 150 minutes.
      </p>
      <p className="text-sm text-slate-600 mt-1">
        पेड पूरे पेपर आधिकारिक पैटर्न पर हैं: 150 प्रश्न, 150 अंक, 150 मिनट।
      </p>

      {papers.length === 0 ? (
        <div className="card p-10 mt-8 text-center text-slate-600">
          अभी कोई पेड पूरा पेपर प्रकाशित नहीं है।
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {grouped.map((level) => (
            <section key={level.level}>
              <h2 className="text-lg font-bold text-slate-900">
                {PAPER_LEVEL_LABELS[level.level].en} · {PAPER_LEVEL_LABELS[level.level].hi}
              </h2>
              <div className="mt-4 space-y-4">
                {level.groups.map((group) =>
                  group.slug ? (
                    <Link
                      key={group.category}
                      href={paidSeriesHref(level.level, group.slug) as Route}
                      className="card block p-5 hover:border-brand-200"
                    >
                      <h3 className="text-base font-semibold text-slate-900">{group.category}</h3>
                      <p className="mt-1 text-sm text-slate-600">{group.labelHi}</p>
                      <p className="mt-1 text-sm text-slate-600">
                        {group.paperCount} {group.paperCount === 1 ? 'paper' : 'papers'} · ₹{(group.minPrice / 100).toFixed(0)} onwards · Open series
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
              <h2 className="text-lg font-bold text-slate-900">अन्य पेपर</h2>
              <div className="mt-4 flex flex-col gap-4">
                {ungrouped.map((test) => (
                  <Link key={test.slug} href={`/paid/paper/${test.slug}`} className="card p-5 hover:border-brand-200">
                    <div className="text-xs font-semibold text-brand-700">{test.subject}</div>
                    <h3 className="text-lg font-bold text-slate-900 mt-1">
                      {seriesPaperName({
                        seriesNumber: test.seriesNumber,
                        subjectEn: tre4SubjectsByCategory[test.subject]?.label ?? test.subject,
                        subjectHi: tre4SubjectsByCategory[test.subject]?.labelHi ?? test.subject,
                      }).en}
                    </h3>
                    <p className="text-sm text-slate-600 mt-3">
                      ₹{(test.pricePaise / 100).toFixed(0)} · {test.totalQuestions} प्रश्न · {test.durationMinutes} मिनट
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
          <h2 className="text-lg font-bold text-slate-800">पुराने सब्जेक्टिव टेस्ट</h2>
          <div className="mt-4 flex flex-col gap-4">
            {legacy.map((test) => (
              <Link key={test.slug} href={`/paid/${test.slug}`} className="card p-5 hover:border-brand-200">
                <div className="text-xs font-semibold text-brand-700">{test.subject}</div>
                <h3 className="text-lg font-bold text-slate-900 mt-1">{test.titleEn}</h3>
                {test.descriptionEn && <p className="text-sm text-slate-600 mt-2">{test.descriptionEn}</p>}
                <p className="text-sm text-slate-600 mt-3">
                  ₹{(test.pricePaise / 100).toFixed(0)} · {test._count.questions} प्रश्न · {test.durationMinutes} मिनट · {test.accessDays} दिन एक्सेस
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
