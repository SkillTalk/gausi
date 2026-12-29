import Link from 'next/link';
import type { Route } from 'next';
import {
  FULL_PAPER_MARKS,
  FULL_PAPER_MINUTES,
  FULL_PAPER_QUESTIONS,
  PAPER_LEVEL_LABELS,
  PAPER_LEVEL_SLUGS,
  PAPER_LEVELS,
  paperLevelFromSlug,
  paidSeriesHref,
  type PaperLevel,
} from '@/content/exams/tre4/paper';
import { tre4SubjectSeries, tre4SubjectsByCategory } from '@/content/exams/tre4/subjects';
import { sortPaperSeries } from '@/lib/paid/paper-series';

export type Tre4LandingPaper = {
  slug: string;
  subject: string;
  paperLevel: string | null;
  paperFormat: string;
  totalQuestions: number;
  durationMinutes: number;
  topic: string;
  publishedAt: string;
};

function isFullPaper(paper: Tre4LandingPaper) {
  return (
    paper.paperFormat === 'FULL_PAPER' ||
    (paper.totalQuestions === FULL_PAPER_QUESTIONS && paper.durationMinutes === FULL_PAPER_MINUTES)
  );
}

export function Tre4ClassLanding({
  papers,
  selectedSlug,
}: {
  papers: Tre4LandingPaper[];
  selectedSlug?: string;
}) {
  const selectedLevel = selectedSlug ? paperLevelFromSlug(selectedSlug) : null;
  const fullPapers = papers.filter(isFullPaper);

  const counts = new Map<PaperLevel, number>();
  for (const level of PAPER_LEVELS) counts.set(level, 0);
  for (const paper of fullPapers) {
    if (paper.paperLevel && paper.paperLevel in PAPER_LEVEL_SLUGS) {
      const level = paper.paperLevel as PaperLevel;
      counts.set(level, (counts.get(level) ?? 0) + 1);
    }
  }

  const levelPapers = selectedLevel
    ? fullPapers.filter((paper) => paper.paperLevel === selectedLevel)
    : [];
  const class15Papers = sortPaperSeries(levelPapers.filter((paper) => paper.subject === 'General Studies'));
  const subjectGroups = tre4SubjectSeries
    .map((subject) => ({
      ...subject,
      papers: sortPaperSeries(levelPapers.filter((paper) => paper.subject === subject.category)),
    }))
    .filter((subject) => subject.papers.length > 0);
  const comingSoonSubjects = tre4SubjectSeries.filter(
    (subject) => !levelPapers.some((paper) => paper.subject === subject.category),
  );

  return (
    <section className="bg-[#F4F6FB] text-slate-900">
      <div className="container space-y-5 py-8 sm:py-10">
        <div className="rounded-3xl bg-slate-900 px-5 py-6 text-white sm:px-7">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-200">
            Bihar · BPSC TRE 4
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            BPSC TRE 4 Mock Test
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/80">
            Class-wise full papers for Class 1–5, 6–8, 9–10 and 11–12. {FULL_PAPER_QUESTIONS} questions, {FULL_PAPER_MARKS} marks, {FULL_PAPER_MINUTES} minutes.
          </p>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/75">
            अपना वर्ग चुनें। हर पूरा पेपर {FULL_PAPER_QUESTIONS} प्रश्न, {FULL_PAPER_MARKS} अंक और {FULL_PAPER_MINUTES} मिनट का है।
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold tracking-tight">Choose your class · अपना वर्ग चुनें</h2>
          <p className="mt-1 text-sm text-slate-600">Select a class to open its papers. वर्ग चुनते ही उस वर्ग के पेपर खुलेंगे।</p>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {PAPER_LEVELS.map((level) => {
              const count = counts.get(level) ?? 0;
              const selected = selectedLevel === level;
              return (
                <Link
                  key={level}
                  href={`/tre4?varg=${PAPER_LEVEL_SLUGS[level]}` as Route}
                  aria-current={selected ? 'page' : undefined}
                  className={`rounded-2xl p-4 text-left ring-1 transition ${
                    selected
                      ? 'bg-slate-900 text-white ring-slate-900'
                      : 'bg-white text-slate-900 ring-slate-200'
                  }`}
                >
                  <p className="text-base font-semibold">{PAPER_LEVEL_LABELS[level].hi}</p>
                  <p className={`mt-1 text-xs ${selected ? 'text-white/70' : 'text-slate-600'}`}>
                    {PAPER_LEVEL_LABELS[level].en}
                  </p>
                  <p className={`mt-4 text-xs font-medium ${selected ? 'text-amber-200' : 'text-slate-600'}`}>
                    {count > 0 ? `${count} ${count === 1 ? 'paper' : 'papers'} · पेपर उपलब्ध` : 'Coming soon · जल्द आएगा'}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>

        {selectedLevel === 'CLASS_1_5' && (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold tracking-tight">वर्ग 1–5 के पेपर</h2>
            {class15Papers.length > 0 ? (
              class15Papers.map((paper) => (
                <Link
                  key={paper.slug}
                  href={`/paid/paper/${paper.slug}` as Route}
                  className="flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-slate-200"
                >
                  <div>
                    <p className="font-semibold">Paper {paper.seriesNumber} · पेपर {paper.seriesNumber}</p>
                    <p className="mt-1 text-sm text-slate-600">भाषा + सामान्य अध्ययन · 150 प्रश्न · 150 मिनट</p>
                  </div>
                  <span className="text-sm font-semibold">खोलें</span>
                </Link>
              ))
            ) : (
              <p className="rounded-2xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200">
                वर्ग 1–5 का पूरा पेपर जल्द आएगा। नीचे फ्री प्रैक्टिस से तैयारी जारी रख सकते हो।
              </p>
            )}
          </div>
        )}

        {selectedLevel && selectedLevel !== 'CLASS_1_5' && (
          <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200">
            <h2 className="text-lg font-semibold tracking-tight">
              {PAPER_LEVEL_LABELS[selectedLevel].hi} के विषय
            </h2>
            <p className="mt-1 text-sm text-slate-600">विषय चुनें। हर विषय पेपर 150 प्रश्न · 150 मिनट का है।</p>
            {subjectGroups.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-3">
                {subjectGroups.map((subject) => (
                  <Link
                    key={subject.slug}
                    href={paidSeriesHref(selectedLevel, subject.slug) as Route}
                    className="rounded-2xl bg-slate-900 p-4 text-white"
                  >
                    <p className="font-semibold">{subject.label}</p>
                    <p className="mt-1 text-xs text-white/70">{subject.labelHi}</p>
                    <p className="mt-1 text-xs text-white/70">{subject.papers.length} {subject.papers.length === 1 ? 'paper' : 'papers'} · Open series</p>
                  </Link>
                ))}
              </div>
            )}
            {comingSoonSubjects.length > 0 && (
              <details className="mt-4 rounded-2xl bg-slate-50 px-4 py-3">
                <summary className="cursor-pointer text-sm font-medium text-slate-700">
                  {comingSoonSubjects.length} विषय जल्द आएंगे
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {comingSoonSubjects.map((subject) => subject.labelHi).join(', ')}
                </p>
              </details>
            )}
          </div>
        )}

        {!selectedLevel && fullPapers.length > 0 && (
          <p className="text-sm text-slate-600">
            उपलब्ध पेपर:{' '}
            {Array.from(new Set(fullPapers.map((paper) => tre4SubjectsByCategory[paper.subject]?.labelHi ?? paper.subject))).join(' · ')}
          </p>
        )}
      </div>
    </section>
  );
}
