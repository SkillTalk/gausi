import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Route } from 'next';
import {
  FULL_PAPER_MARKS,
  FULL_PAPER_MINUTES,
  FULL_PAPER_QUESTIONS,
  PAPER_LEVEL_LABELS,
  paperLevelFromSlug,
} from '@/content/exams/tre4/paper';
import { tre4SubjectsBySlug } from '@/content/exams/tre4/subjects';
import { getPublishedPaidPapers } from '@/lib/test-provider';
import { difficultyLabelHi, languageLabelHi, sortPaperSeries } from '@/lib/paid/paper-series';

export const dynamic = 'force-dynamic';

type Props = { params: { level: string; subject: string } };

function isFullPaper(paper: { paperFormat: string; totalQuestions: number; durationMinutes: number }) {
  return (
    paper.paperFormat === 'FULL_PAPER' ||
    (paper.totalQuestions === FULL_PAPER_QUESTIONS && paper.durationMinutes === FULL_PAPER_MINUTES)
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const level = paperLevelFromSlug(params.level);
  const subject = tre4SubjectsBySlug[params.subject];
  if (!level || !subject) return { title: 'Paid test series' };

  return {
    title: `${PAPER_LEVEL_LABELS[level].en} ${subject.label} series`,
    description: `Paid BPSC TRE 4 ${subject.label} papers for ${PAPER_LEVEL_LABELS[level].en}.`,
    alternates: { canonical: `/paid/series/${params.level}/${params.subject}` },
  };
}

export default async function PaidSubjectSeriesPage({ params }: Props) {
  const level = paperLevelFromSlug(params.level);
  const subject = tre4SubjectsBySlug[params.subject];
  if (!level || !subject) notFound();

  let papers: Awaited<ReturnType<typeof getPublishedPaidPapers>> = [];
  try {
    papers = await getPublishedPaidPapers({ exam: 'BPSC TRE 4', category: subject.category });
  } catch {
    papers = [];
  }

  const series = sortPaperSeries(
    papers.filter((paper) => paper.paperLevel === level && isFullPaper(paper)),
  );

  return (
    <div className="bg-[#F4F6FB] pb-10 text-slate-900">
      <div className="container max-w-3xl space-y-5 py-6">
        <Link href={'/' as Route} className="text-sm font-medium text-slate-500">
          ← {PAPER_LEVEL_LABELS[level].hi}
        </Link>

        <section className="rounded-3xl bg-slate-900 p-5 text-white sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-200">
            {PAPER_LEVEL_LABELS[level].hi} · पेड सीरीज
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">{subject.labelHi}</h1>
          <p className="mt-1 text-sm text-white/60">{subject.label}</p>
          <p className="mt-4 text-sm text-white/70">
            {series.length > 0
              ? `${series.length} पेपर उपलब्ध · हर पेपर ${FULL_PAPER_QUESTIONS} प्रश्न · ${FULL_PAPER_MINUTES} मिनट · ${FULL_PAPER_MARKS} अंक`
              : 'इस विषय के पेपर जल्द आएंगे।'}
          </p>
        </section>

        {series.length > 0 ? (
          <div className="space-y-3">
            {series.map((paper) => (
              <Link
                key={paper.slug}
                href={`/paid/paper/${paper.slug}` as Route}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
              >
                <div className="min-w-0">
                  <p className="text-base font-semibold">पेपर {paper.seriesNumber}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {difficultyLabelHi(paper.difficultyLabel)}
                    {languageLabelHi(paper.paperLanguage) ? ` · ${languageLabelHi(paper.paperLanguage)}` : ''}
                    {' · '}
                    {paper.totalQuestions} प्रश्न · {paper.durationMinutes} मिनट
                  </p>
                </div>
                <p className="shrink-0 text-sm font-semibold text-slate-900">
                  ₹{(paper.pricePaise / 100).toFixed(0)}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200">
            <p className="text-sm text-slate-500">इस विषय की टेस्ट सीरीज अभी उपलब्ध नहीं है।</p>
          </div>
        )}
      </div>
    </div>
  );
}
