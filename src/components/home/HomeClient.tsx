'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import {
  FULL_PAPER_MARKS,
  FULL_PAPER_MINUTES,
  FULL_PAPER_QUESTIONS,
  PAPER_LEVEL_LABELS,
  PAPER_LEVELS,
  paidSeriesHref,
  type PaperLevel,
} from '@/content/exams/tre4/paper';
import { tre4SubjectSeries } from '@/content/exams/tre4/subjects';
import { difficultyLabelHi, languageLabelHi, sortPaperSeries } from '@/lib/paid/paper-series';

export type HomeFreeTest = {
  id: string;
  slug: string;
  title: string;
  titleHi: string;
  subject: string;
  date: string;
  totalQuestions: number;
  durationMinutes: number;
  difficulty: string;
};

export type HomePaidPaper = {
  id: string;
  slug: string;
  title: string;
  titleHi: string;
  subject: string;
  paperLevel: string | null;
  paperFormat: string;
  totalQuestions: number;
  durationMinutes: number;
  pricePaise: number;
  topic: string;
  difficultyLabel: string;
  paperLanguage: string | null;
  publishedAt: string;
};

export type HomeTopic = {
  id: string;
  label: string;
  labelHi: string;
  testCount: number;
};

export type HomeSubject = {
  slug: string;
  label: string;
  labelHi: string;
  category: string;
  testCount: number;
};

type ResumeCandidate = {
  id: string;
  slug: string;
  title: string;
  titleHi: string;
  href: Route;
};

type Props = {
  initialLevel: PaperLevel | null;
  latestTest: HomeFreeTest | null;
  recentTests: HomeFreeTest[];
  paidPapers: HomePaidPaper[];
  resumeTests: ResumeCandidate[];
  topics: HomeTopic[];
  subjects: HomeSubject[];
};

type ResumeTarget = {
  href: Route;
  title: string;
};

const CLASS_STORAGE_KEY = 'gausi_home_class';
const DEMO_CLASS_STORAGE_KEY = 'gausi_demo_class';
const CLASS_COOKIE = 'gausi_home_class';

function isPaperLevel(value: string | null | undefined): value is PaperLevel {
  return !!value && (PAPER_LEVELS as readonly string[]).includes(value);
}

function rupees(pricePaise: number) {
  return `₹${(pricePaise / 100).toFixed(0)}`;
}

function persistClass(level: PaperLevel | null) {
  if (level) {
    window.localStorage.setItem(CLASS_STORAGE_KEY, level);
    document.cookie = `${CLASS_COOKIE}=${level}; path=/; max-age=31536000; samesite=lax`;
    return;
  }
  window.localStorage.removeItem(CLASS_STORAGE_KEY);
  window.localStorage.removeItem(DEMO_CLASS_STORAGE_KEY);
  document.cookie = `${CLASS_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

function findResumeTarget(tests: ResumeCandidate[]): ResumeTarget | null {
  if (typeof window === 'undefined') return null;

  for (const test of tests) {
    try {
      const raw = window.localStorage.getItem(`exam-session-${test.id}`);
      if (!raw) continue;
      const session = JSON.parse(raw) as { submitted?: boolean; expiresAt?: number };
      if (session.submitted) continue;
      if (typeof session.expiresAt === 'number' && session.expiresAt <= Date.now()) continue;
      return {
        href: test.href,
        title: test.titleHi || test.title,
      };
    } catch {
      continue;
    }
  }

  return null;
}

export function resolvePaperLevel(paper: HomePaidPaper): PaperLevel | null {
  if (isPaperLevel(paper.paperLevel)) return paper.paperLevel;

  const text = `${paper.title} ${paper.titleHi}`.toLowerCase();
  if (/1\s*[–-]\s*5|वर्ग\s*1/.test(text)) return 'CLASS_1_5';
  if (/6\s*[–-]\s*8|वर्ग\s*6/.test(text)) return 'CLASS_6_8';
  if (/9\s*[–-]\s*10|वर्ग\s*9/.test(text)) return 'CLASS_9_10';
  if (/11\s*[–-]\s*12|वर्ग\s*11/.test(text)) return 'CLASS_11_12';
  if (paper.subject === 'General Studies') return 'CLASS_1_5';
  return null;
}

export function isFullPaper(paper: HomePaidPaper) {
  return (
    paper.paperFormat === 'FULL_PAPER' ||
    (paper.totalQuestions === FULL_PAPER_QUESTIONS && paper.durationMinutes === FULL_PAPER_MINUTES)
  );
}

function isSubjectPaper(paper: HomePaidPaper) {
  return tre4SubjectSeries.some((subject) => subject.category === paper.subject);
}

export function HomeClient({
  initialLevel,
  latestTest,
  recentTests,
  paidPapers,
  resumeTests,
  topics,
  subjects,
}: Props) {
  const [level, setLevel] = useState<PaperLevel | null>(initialLevel);
  const [resume, setResume] = useState<ResumeTarget | null>(null);

  useEffect(() => {
    if (!initialLevel) {
      const saved =
        window.localStorage.getItem(CLASS_STORAGE_KEY) ??
        window.localStorage.getItem(DEMO_CLASS_STORAGE_KEY);
      if (isPaperLevel(saved)) {
        setLevel(saved);
        persistClass(saved);
      }
    }
    setResume(findResumeTarget(resumeTests));
  }, [initialLevel, resumeTests]);

  function chooseLevel(next: PaperLevel) {
    setLevel(next);
    persistClass(next);
  }

  const papersForLevel = useMemo(() => {
    if (!level) return [];
    return paidPapers.filter((paper) => resolvePaperLevel(paper) === level && isFullPaper(paper));
  }, [level, paidPapers]);

  const classFullPapers = sortPaperSeries(
    level === 'CLASS_1_5'
      ? papersForLevel
      : papersForLevel.filter((paper) => !isSubjectPaper(paper)),
  );
  const classSubjectPapers =
    level && level !== 'CLASS_1_5' ? papersForLevel.filter((paper) => isSubjectPaper(paper)) : [];
  const classSubjectGroups = tre4SubjectSeries
    .map((subject) => ({
      ...subject,
      papers: sortPaperSeries(classSubjectPapers.filter((paper) => paper.subject === subject.category)),
    }))
    .filter((subject) => subject.papers.length > 0);
  const leftoverSubjectPapers = sortPaperSeries(
    classSubjectPapers.filter(
      (paper) => !tre4SubjectSeries.some((subject) => subject.category === paper.subject),
    ),
  );

  const papersByClass = useMemo(() => {
    const counts = new Map<PaperLevel, number>();
    for (const item of PAPER_LEVELS) counts.set(item, 0);
    for (const paper of paidPapers) {
      const paperLevel = resolvePaperLevel(paper);
      if (paperLevel && isFullPaper(paper)) {
        counts.set(paperLevel, (counts.get(paperLevel) ?? 0) + 1);
      }
    }
    return counts;
  }, [paidPapers]);

  const readyTopics = topics.filter((topic) => topic.testCount > 0);
  const startHref = (latestTest ? `/tre4/${latestTest.slug}/instructions` : '/tre4/daily') as Route;
  const selectedClassLabel = level ? PAPER_LEVEL_LABELS[level].hi : null;

  return (
    <div className="bg-[#F4F6FB] pb-10 text-slate-900">
      <div className="container space-y-5 py-5 sm:py-7">
        <section className="rounded-3xl bg-slate-900 px-5 py-6 text-white sm:px-7">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-200">BPSC TRE 4 · Paid papers</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {FULL_PAPER_QUESTIONS} प्रश्न · {FULL_PAPER_MINUTES} मिनट
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/70">
            वर्ग चुनें। फिर उस वर्ग का पूरा पेपर, या वर्ग के अंदर विषयवार पेपर खोलें। हर पेपर {FULL_PAPER_MARKS} अंक का है।
          </p>
          <div className="mt-5 grid grid-cols-3 gap-2 text-center sm:max-w-md">
            {[
              [String(FULL_PAPER_QUESTIONS), 'प्रश्न'],
              [String(FULL_PAPER_MINUTES), 'मिनट'],
              [String(FULL_PAPER_MARKS), 'अंक'],
            ].map(([value, label]) => (
              <div key={label} className="rounded-2xl bg-white/10 px-2 py-3">
                <p className="text-xl font-semibold">{value}</p>
                <p className="text-[11px] text-white/60">{label}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">अपना वर्ग चुनें</h2>
              <p className="mt-1 text-sm text-slate-500">पेपर वर्ग के हिसाब से हैं।</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {PAPER_LEVELS.map((item) => {
              const count = papersByClass.get(item) ?? 0;
              const selected = level === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => chooseLevel(item)}
                  className={`rounded-2xl p-4 text-left ring-1 transition ${
                    selected
                      ? 'bg-slate-900 text-white ring-slate-900'
                      : 'bg-white text-slate-900 ring-slate-200'
                  }`}
                >
                  <p className="text-base font-semibold">{PAPER_LEVEL_LABELS[item].hi}</p>
                  <p className={`mt-1 text-xs ${selected ? 'text-white/60' : 'text-slate-500'}`}>
                    {PAPER_LEVEL_LABELS[item].en}
                  </p>
                  <p className={`mt-4 text-xs font-medium ${selected ? 'text-amber-200' : 'text-slate-500'}`}>
                    {count > 0 ? `${count} पेपर उपलब्ध` : 'पेपर जल्द आएगा'}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {level && (
          <section className="space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{selectedClassLabel}</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight">इस वर्ग के पेड पेपर</h2>
            </div>

            {classFullPapers.length > 0
              ? classFullPapers.map((paper) => (
                  <article key={paper.slug} className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-800">पूरा पेपर</p>
                      <p className="text-sm font-semibold">{rupees(paper.pricePaise)}</p>
                    </div>
                    <h3 className="mt-3 text-xl font-semibold leading-snug tracking-tight">
                      पेपर {paper.seriesNumber}
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">{paper.titleHi || paper.title}</p>
                    <p className="mt-3 text-sm text-slate-500">
                      {difficultyLabelHi(paper.difficultyLabel)}
                      {languageLabelHi(paper.paperLanguage) ? ` · ${languageLabelHi(paper.paperLanguage)}` : ''}
                      {' · '}
                      {paper.totalQuestions} प्रश्न · {paper.durationMinutes} मिनट · {FULL_PAPER_MARKS} अंक
                    </p>
                    <Link
                      href={`/paid/paper/${paper.slug}`}
                      className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-2xl bg-slate-900 text-base font-semibold text-white hover:bg-black"
                    >
                      पेपर खोलें · {rupees(paper.pricePaise)}
                    </Link>
                  </article>
                ))
              : level === 'CLASS_1_5' && (
                  <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200">
                    <h3 className="text-lg font-semibold">{selectedClassLabel} का पूरा पेपर अभी नहीं है</h3>
                    <p className="mt-1 text-sm text-slate-500">
                      यह पेपर {FULL_PAPER_QUESTIONS} प्रश्न और {FULL_PAPER_MINUTES} मिनट का होगा। नीचे फ्री प्रैक्टिस से तैयारी जारी रख सकते हो।
                    </p>
                  </div>
                )}

            {level !== 'CLASS_1_5' && (
              <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                <h3 className="text-base font-semibold tracking-tight">विषयवार पेपर</h3>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedClassLabel} के अंदर विषय चुनें। हर विषय पेपर भी 150 प्रश्न · 150 मिनट का है।
                </p>

                {(classSubjectGroups.length > 0 || leftoverSubjectPapers.length > 0) && (
                  <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-3">
                    {classSubjectGroups.map((subject) => (
                      <Link
                        key={subject.slug}
                        href={paidSeriesHref(level, subject.slug) as Route}
                        className="rounded-2xl bg-slate-900 p-4 text-white"
                      >
                        <p className="font-semibold">{subject.labelHi}</p>
                        <p className="mt-1 text-xs text-white/60">
                          {subject.papers.length} पेपर · सीरीज खोलें
                        </p>
                      </Link>
                    ))}
                    {leftoverSubjectPapers.map((paper) => (
                      <Link
                        key={paper.slug}
                        href={`/paid/paper/${paper.slug}` as Route}
                        className="rounded-2xl bg-slate-900 p-4 text-white"
                      >
                        <p className="font-semibold">{paper.subject}</p>
                        <p className="mt-1 text-xs text-white/60">पेपर {paper.seriesNumber}</p>
                      </Link>
                    ))}
                  </div>
                )}

                {tre4SubjectSeries.some(
                  (subject) => !classSubjectPapers.some((paper) => paper.subject === subject.category),
                ) && (
                  <div className="mt-4">
                    <p className="text-xs font-medium text-slate-500">जल्द आने वाले विषय</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {tre4SubjectSeries
                        .filter((subject) => !classSubjectPapers.some((paper) => paper.subject === subject.category))
                        .map((subject) => (
                          <span
                            key={subject.slug}
                            className="cursor-default rounded-full bg-slate-100 px-3 py-2 text-sm text-slate-400"
                          >
                            {subject.labelHi} · जल्द
                          </span>
                        ))}
                    </div>
                  </div>
                )}
                {classSubjectPapers.length === 0 && (
                  <p className="mt-3 text-sm text-slate-500">इन विषयों के पेपर जल्द आएंगे।</p>
                )}
              </div>
            )}

            {level === 'CLASS_1_5' && (
              <p className="text-sm text-slate-500">
                वर्ग 1–5 का पेपर भाषा + सामान्य अध्ययन का है। इसमें अलग विषय पेपर नहीं होता।
              </p>
            )}
          </section>
        )}

        <section id="free-practice" className="space-y-4 border-t border-slate-200 pt-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">सभी के लिए</p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight">फ्री प्रैक्टिस</h2>
            <p className="mt-1 text-sm text-slate-500">
              डेली टेस्ट, टॉपिक और पुराने फ्री पेपर यहीं हैं। वर्ग चुनने की जरूरत नहीं।
            </p>
          </div>

          {resume && (
            <Link
              href={resume.href}
              className="flex items-center justify-between gap-3 rounded-2xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-amber-800">अधूरा टेस्ट</p>
                <p className="truncate text-sm font-semibold text-slate-900">{resume.title}</p>
              </div>
              <span className="shrink-0 text-sm font-semibold text-amber-900">जारी रखें</span>
            </Link>
          )}

          {latestTest && (
            <article className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">आज का फ्री टेस्ट</p>
                <p className="text-xs font-medium text-slate-500">
                  {latestTest.totalQuestions} प्रश्न · {latestTest.durationMinutes} मिनट
                </p>
              </div>
              <h3 className="mt-3 text-xl font-semibold leading-snug tracking-tight">{latestTest.titleHi}</h3>
              <p className="mt-1 text-sm text-slate-500">{latestTest.title}</p>
              <Link
                href={startHref}
                className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-2xl bg-brand-600 text-base font-semibold text-white hover:bg-brand-700"
              >
                फ्री टेस्ट शुरू करें
              </Link>
            </article>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Link href="/tre4/daily" className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <p className="font-semibold">डेली टेस्ट</p>
              <p className="mt-1 text-sm text-slate-500">सभी फ्री पेपर</p>
            </Link>
            <Link href="/tre4/topics" className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <p className="font-semibold">टॉपिक</p>
              <p className="mt-1 text-sm text-slate-500">कमजोर विषय</p>
            </Link>
            <Link href="/tre4/history" className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <p className="font-semibold">अटेम्प्ट</p>
              <p className="mt-1 text-sm text-slate-500">पिछला स्कोर</p>
            </Link>
            <Link href="/tre4/revision" className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <p className="font-semibold">रिवीजन</p>
              <p className="mt-1 text-sm text-slate-500">गलत प्रश्न</p>
            </Link>
          </div>

          {readyTopics.length > 0 && (
            <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold tracking-tight">टॉपिक प्रैक्टिस</h3>
                <Link href="/tre4/topics" className="text-sm font-medium text-brand-700">
                  सभी
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {readyTopics.map((topic) => (
                  <Link
                    key={topic.id}
                    href={`/tre4/topics?category=${topic.id}` as Route}
                    className="rounded-full bg-slate-100 px-3 py-2 text-sm font-medium text-slate-800"
                  >
                    {topic.labelHi}
                    <span className="ml-1 text-slate-500">{topic.testCount}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {subjects.length > 0 && (
            <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold tracking-tight">फ्री विषय टेस्ट</h3>
                <Link href="/tre4/subjects" className="text-sm font-medium text-brand-700">
                  सभी
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {subjects.map((subject) => (
                  <Link
                    key={subject.slug}
                    href={`/tre4/subjects/${subject.slug}` as Route}
                    className="rounded-full bg-slate-100 px-3 py-2 text-sm font-medium text-slate-800"
                  >
                    {subject.labelHi}
                    <span className="ml-1 text-slate-500">{subject.testCount}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {recentTests.length > 0 && (
            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold tracking-tight">पुराने फ्री टेस्ट</h3>
                <Link href="/tre4/daily" className="text-sm font-medium text-brand-700">
                  सभी
                </Link>
              </div>
              <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
                {recentTests.map((test, index) => (
                  <Link
                    key={test.slug}
                    href={`/tre4/${test.slug}/instructions`}
                    className={`flex items-center justify-between gap-3 px-4 py-3.5 ${
                      index > 0 ? 'border-t border-slate-100' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{test.titleHi || test.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {test.subject} · {test.totalQuestions} प्रश्न · {test.durationMinutes} मिनट
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-brand-700">खोलें</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
