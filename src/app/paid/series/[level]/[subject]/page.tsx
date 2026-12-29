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
import {
  difficultyLabelHi,
  languageLabelHi,
  seriesPaperName,
  sortPaperSeries,
} from '@/lib/paid/paper-series';

export const revalidate = 60;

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
    title: `${PAPER_LEVEL_LABELS[level].en} ${subject.label} Mock Test`,
    description: `Paid BPSC TRE 4 ${PAPER_LEVEL_LABELS[level].en} ${subject.label} full papers. 150 questions, 150 marks, 150 minutes.`,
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
  const levelLabel = PAPER_LEVEL_LABELS[level];

  return (
    <div className="bg-[#F4F6FB] pb-10 text-slate-900">
      <div className="container max-w-3xl space-y-5 py-6">
        <Link href={'/' as Route} className="text-sm font-medium text-slate-500">
          ← {levelLabel.en} · {levelLabel.hi}
        </Link>

        <section className="rounded-3xl bg-slate-900 p-5 text-white sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-200">
            {levelLabel.en} · {levelLabel.hi}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            {levelLabel.en} {subject.label} Test Series
          </h1>
          <p className="mt-1 text-sm text-white/70">
            {levelLabel.hi} {subject.labelHi} टेस्ट सीरीज
          </p>
          <p className="mt-4 text-sm text-white/70">
            {series.length > 0
              ? `${series.length} ${series.length === 1 ? 'paper' : 'papers'} · हर पेपर ${FULL_PAPER_QUESTIONS} प्रश्न · ${FULL_PAPER_MINUTES} मिनट · ${FULL_PAPER_MARKS} अंक`
              : 'Papers for this subject are coming soon. इस विषय के पेपर जल्द आएंगे।'}
          </p>
        </section>

        {series.length > 0 ? (
          <div className="space-y-3">
            {series.map((paper) => {
              const name = seriesPaperName({
                seriesNumber: paper.seriesNumber,
                levelEn: levelLabel.en,
                levelHi: levelLabel.hi,
                subjectEn: subject.label,
                subjectHi: subject.labelHi,
              });
              return (
                <Link
                  key={paper.slug}
                  href={`/paid/paper/${paper.slug}` as Route}
                  className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:ring-slate-300 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-lg font-semibold text-white">
                      {paper.seriesNumber}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                        Paper {paper.seriesNumber} of {series.length}
                      </p>
                      <p className="mt-1 text-base font-semibold leading-snug">{name.en}</p>
                      <p className="mt-0.5 text-sm text-slate-600">{name.hi}</p>
                      <p className="mt-2 text-sm text-slate-500">
                        {difficultyLabelHi(paper.difficultyLabel)}
                        {languageLabelHi(paper.paperLanguage) ? ` · ${languageLabelHi(paper.paperLanguage)}` : ''}
                        {' · '}
                        {paper.totalQuestions} questions · {FULL_PAPER_MARKS} marks · {paper.durationMinutes} min
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:block sm:shrink-0 sm:text-right">
                    <p className="text-base font-semibold text-slate-900">₹{(paper.pricePaise / 100).toFixed(0)}</p>
                    <span className="inline-flex rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white">
                      Open paper · खोलें
                    </span>
                  </div>
                </Link>
              );
            })}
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
