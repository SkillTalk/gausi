'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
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
import { resetTiltCard, tiltCard } from '@/components/home/cinematic-tilt';
import { PaidPaperOpenLink } from '@/components/paid/PaidPaperOpenLink';
import styles from '@/components/home/cinematic-home-demo.module.css';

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

function todayInIndia() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function formatHindiDate(date: string) {
  const parsed = new Date(`${date}T00:00:00+05:30`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' });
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

  const byId = new Map(tests.map((test) => [test.id, test]));
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (!key?.startsWith('exam-session-')) continue;
    const test = byId.get(key.slice('exam-session-'.length));
    if (!test) continue;
    try {
      const raw = window.localStorage.getItem(key);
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

function minPriceLabel(papers: HomePaidPaper[]) {
  if (papers.length === 0) return null;
  const min = Math.min(...papers.map((paper) => paper.pricePaise));
  return rupees(min);
}

export function HomeClient({
  latestTest,
  recentTests,
  paidPapers,
  resumeTests,
  topics,
  subjects,
}: Props) {
  const [level, setLevel] = useState<PaperLevel | null>(null);
  const [resume, setResume] = useState<ResumeTarget | null>(null);
  const [burst, setBurst] = useState<{ level: PaperLevel; id: number } | null>(null);
  const papersRef = useRef<HTMLElement>(null);
  const shouldRevealPapers = useRef(false);
  const burstTimer = useRef<number | null>(null);
  const [revealTick, setRevealTick] = useState(0);

  useEffect(() => {
    const saved =
      window.localStorage.getItem(CLASS_STORAGE_KEY) ??
      window.localStorage.getItem(DEMO_CLASS_STORAGE_KEY);
    if (isPaperLevel(saved)) {
      setLevel(saved);
      persistClass(saved);
    }
    setResume(findResumeTarget(resumeTests));
  }, [resumeTests]);

  function chooseLevel(next: PaperLevel) {
    shouldRevealPapers.current = true;
    setLevel(next);
    persistClass(next);
    setRevealTick((tick) => tick + 1);
    setBurst({ level: next, id: Date.now() });
    if (burstTimer.current) window.clearTimeout(burstTimer.current);
    burstTimer.current = window.setTimeout(() => setBurst(null), 720);
  }

  useEffect(() => {
    return () => {
      if (burstTimer.current) window.clearTimeout(burstTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!level || !shouldRevealPapers.current) return;
    const node = papersRef.current;
    if (!node) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const delay = reduceMotion ? 0 : 240;
    const timer = window.setTimeout(() => {
      shouldRevealPapers.current = false;
      const keepAbove = Math.min(210, Math.round(window.innerHeight * 0.26));
      const top = node.getBoundingClientRect().top + window.scrollY - 88 - keepAbove;
      window.scrollTo({
        top: Math.max(0, top),
        behavior: reduceMotion ? 'auto' : 'smooth',
      });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [level, revealTick]);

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
  const comingSoonSubjects = tre4SubjectSeries.filter(
    (subject) => !classSubjectPapers.some((paper) => paper.subject === subject.category),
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
  const latestIsToday = latestTest?.date === todayInIndia();

  return (
    <div className={styles.pageInner}>
        <section className={styles.hero}>
          <div>
          <p className={styles.kicker}>Bihar · BPSC TRE 4</p>
          <h1 className={styles.title}>
            BPSC TRE 4 Mock Test
            <span>वर्ग चुनो, पूरा पेपर खोलो</span>
          </h1>
          <p className={styles.lead}>
            Class 1–5, 6–8, 9–10 and 11–12 full papers: {FULL_PAPER_QUESTIONS} questions, {FULL_PAPER_MARKS} marks, {FULL_PAPER_MINUTES} minutes.
          </p>
          <p className={styles.lead}>
            अपना वर्ग चुनें। पूरा पेपर {FULL_PAPER_QUESTIONS} प्रश्न, {FULL_PAPER_MARKS} अंक और {FULL_PAPER_MINUTES} मिनट का है। फ्री प्रैक्टिस भी यहीं से शुरू कर सकते हो।
          </p>
          <div className={styles.actions}>
            <a href="#choose-class" className={styles.primary}>
              Choose class · वर्ग चुनें
            </a>
            <a href="#free-practice" className={styles.ghost}>
              Free practice · फ्री प्रैक्टिस
            </a>
          </div>
          </div>
          <div className={styles.metrics}>
            {[
              [String(FULL_PAPER_QUESTIONS), 'Questions · प्रश्न'],
              [String(FULL_PAPER_MINUTES), 'Minutes · मिनट'],
              [String(FULL_PAPER_MARKS), 'Marks · अंक'],
            ].map(([value, label]) => (
              <div key={label} className={styles.metric}>
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>

        <section id="choose-class">
          <div className={styles.sectionHead}>
            <div>
              <h2>Choose your class · अपना वर्ग चुनें</h2>
              <p>Papers are class-wise. पेपर वर्ग के हिसाब से हैं।</p>
            </div>
          </div>

          <div className={styles.space}>
          <div className={styles.grid}>
            {PAPER_LEVELS.map((item) => {
              const count = papersByClass.get(item) ?? 0;
              const selected = level === item;
              const bursting = burst?.level === item;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => chooseLevel(item)}
                  onPointerMove={tiltCard}
                  onPointerLeave={resetTiltCard}
                  className={`${styles.card} ${selected ? styles.cardSelected : ''} ${bursting ? styles.cardBurst : ''}`}
                >
                  {bursting ? (
                    <span key={burst.id} className={styles.sparkleBurst} aria-hidden>
                      <span className={styles.boomRing} />
                      <span className={styles.spark} />
                      <span className={styles.spark} />
                      <span className={styles.spark} />
                      <span className={styles.spark} />
                      <span className={styles.spark} />
                      <span className={styles.spark} />
                      <span className={styles.spark} />
                      <span className={styles.spark} />
                    </span>
                  ) : null}
                  <div className={styles.cardLabel}>{PAPER_LEVEL_LABELS[item].hi}</div>
                  <div className={styles.cardMeta}>{PAPER_LEVEL_LABELS[item].en}</div>
                  <div className={styles.cardFoot}>
                    {selected
                      ? 'खुल गया · नीचे देखें'
                      : count > 0
                        ? `${count} ${count === 1 ? 'paper' : 'papers'} · पेपर उपलब्ध`
                        : 'Coming soon · जल्द आएगा'}
                  </div>
                </button>
              );
            })}
          </div>
          </div>
        </section>

        {level && (
          <section key={level} ref={papersRef} className={`${styles.panel} ${styles.classReveal}`}>
            <div className={styles.sectionHead} style={{ marginTop: 0 }}>
              <div>
              <p className={styles.kicker}>{selectedClassLabel} · खुल गया</p>
              <h2>Paid papers for this class · इस वर्ग के पेड पेपर</h2>
              </div>
            </div>

            {classFullPapers.length > 0
              ? classFullPapers.map((paper) => (
                  <article key={paper.slug} className={`${styles.card} ${styles.rowCard}`}>
                    <div className={styles.rowTop}>
                      <p className={styles.kicker}>Full paper · पूरा पेपर</p>
                      <p className={styles.cardFoot}>{rupees(paper.pricePaise)}</p>
                    </div>
                    <h3 className={styles.cardLabel}>
                      Paper {paper.seriesNumber} · पेपर {paper.seriesNumber}
                    </h3>
                    <p className={styles.cardMeta}>{paper.titleHi || paper.title}</p>
                    <p className={styles.cardMeta}>
                      {difficultyLabelHi(paper.difficultyLabel)}
                      {languageLabelHi(paper.paperLanguage) ? ` · ${languageLabelHi(paper.paperLanguage)}` : ''}
                      {' · '}
                      {paper.totalQuestions} प्रश्न · {paper.durationMinutes} मिनट · {FULL_PAPER_MARKS} अंक
                    </p>
                    <PaidPaperOpenLink slug={paper.slug} href={`/paid/paper/${paper.slug}` as Route} className={styles.primary}>
                      Open paper · पेपर खोलें · {rupees(paper.pricePaise)}
                    </PaidPaperOpenLink>
                  </article>
                ))
              : papersForLevel.length === 0 && (
                  <div>
                    <h3 className={styles.cardLabel}>{selectedClassLabel} के पेपर अभी नहीं हैं</h3>
                    <p className={styles.lead}>
                      यह पेपर {FULL_PAPER_QUESTIONS} प्रश्न और {FULL_PAPER_MINUTES} मिनट का होगा। नीचे फ्री प्रैक्टिस से तैयारी जारी रख सकते हो।
                    </p>
                    <a href="#free-practice" className={styles.primary}>
                      फ्री प्रैक्टिस खोलें
                    </a>
                  </div>
                )}

            {level !== 'CLASS_1_5' && classSubjectGroups.length + leftoverSubjectPapers.length > 0 && (
              <div>
                <h3 className={styles.groupTitle}>Subject papers · विषयवार पूरे पेपर</h3>
                <p className={styles.lead}>
                  {selectedClassLabel} के अंदर विषय चुनें। हर विषय पेपर भी 150 प्रश्न · 150 मिनट का है।
                </p>

                <div className={styles.space}>
                <div className={`${styles.subjectGrid} ${styles.subjectReveal}`}>
                  {classSubjectGroups.map((subject) => (
                    <Link
                      key={subject.slug}
                      href={paidSeriesHref(level, subject.slug) as Route}
                      className={styles.card}
                      onPointerMove={tiltCard}
                      onPointerLeave={resetTiltCard}
                    >
                      <div className={styles.cardLabel}>{subject.label}</div>
                      <div className={styles.cardMeta}>{subject.labelHi}</div>
                      <div className={styles.cardFoot}>
                        {subject.papers.length} {subject.papers.length === 1 ? 'paper' : 'papers'} · {minPriceLabel(subject.papers)} से
                      </div>
                    </Link>
                  ))}
                  {leftoverSubjectPapers.map((paper) => (
                    <PaidPaperOpenLink
                      key={paper.slug}
                      slug={paper.slug}
                      href={`/paid/paper/${paper.slug}` as Route}
                      className={styles.card}
                    >
                      <div className={styles.cardLabel}>{paper.subject}</div>
                      <div className={styles.cardMeta}>
                        Paper {paper.seriesNumber} · पेपर {paper.seriesNumber} · {rupees(paper.pricePaise)}
                      </div>
                    </PaidPaperOpenLink>
                  ))}
                </div>
                </div>

                {comingSoonSubjects.length > 0 && (
                  <details className={styles.panel}>
                    <summary className={styles.cardMeta}>
                      {comingSoonSubjects.length} विषय जल्द आएंगे
                    </summary>
                    <p className={styles.lead}>
                      {comingSoonSubjects.map((subject) => subject.labelHi).join(', ')}
                    </p>
                  </details>
                )}
              </div>
            )}

            {level === 'CLASS_1_5' && classFullPapers.length > 0 && (
              <p className={styles.lead}>
                वर्ग 1–5 का पेपर भाषा + सामान्य अध्ययन का है। इसमें अलग विषय पेपर नहीं होता।
              </p>
            )}
          </section>
        )}

        <p className={styles.lead}>
          <Link href="/tre4">Class-wise TRE 4 mock tests</Link>
          {' · '}
          <Link href={'/tre4/class/class-1-5' as Route}>Class 1–5</Link>
          {' · '}
          <Link href={'/tre4/class/class-6-8' as Route}>Class 6–8</Link>
          {' · '}
          <Link href={'/tre4/class/class-9-10' as Route}>Class 9–10</Link>
          {' · '}
          <Link href={'/tre4/class/class-11-12' as Route}>Class 11–12</Link>
          {' · '}
          <Link href="/paid">Paid full papers</Link>
          {' · '}
          <Link href="/tre4/daily">Free practice tests</Link>
        </p>

        <section id="free-practice" className={styles.panel}>
          <div className={styles.sectionHead} style={{ marginTop: 0 }}>
            <div>
            <p className={styles.kicker}>Free for everyone · सभी के लिए</p>
            <h2>Free practice · फ्री प्रैक्टिस</h2>
            <p>
              Daily tests, topics, and older free papers. No class selection needed. डेली टेस्ट और टॉपिक यहीं हैं।
            </p>
            </div>
          </div>

          {resume && (
            <Link href={resume.href} className={`${styles.card} ${styles.rowCard}`}>
              <div className={styles.rowTop}>
                <div>
                  <p className={styles.kicker}>अधूरा टेस्ट</p>
                  <p className={styles.cardLabel}>{resume.title}</p>
                </div>
                <span className={styles.cardFoot}>जारी रखें</span>
              </div>
            </Link>
          )}

          {latestTest && (
            <article className={`${styles.card} ${styles.rowCard}`}>
              <div className={styles.rowTop}>
                <p className={styles.kicker}>
                  {latestIsToday ? 'आज का फ्री टेस्ट' : 'नया फ्री टेस्ट'}
                </p>
                <p className={styles.cardMeta}>
                  {formatHindiDate(latestTest.date)} · {latestTest.totalQuestions} प्रश्न · {latestTest.durationMinutes} मिनट
                </p>
              </div>
              <h3 className={styles.cardLabel}>{latestTest.titleHi}</h3>
              <p className={styles.cardMeta}>{latestTest.title}</p>
              <Link href={startHref} className={styles.primary}>
                Start free test · फ्री टेस्ट शुरू करें
              </Link>
            </article>
          )}

          <div className={styles.space}>
          <div className={styles.grid}>
            <Link href="/tre4/daily" className={styles.card} onPointerMove={tiltCard} onPointerLeave={resetTiltCard}>
              <div className={styles.cardLabel}>Daily tests</div>
              <div className={styles.cardMeta}>सभी फ्री पेपर</div>
            </Link>
            <Link href="/tre4/topics" className={styles.card} onPointerMove={tiltCard} onPointerLeave={resetTiltCard}>
              <div className={styles.cardLabel}>Topics</div>
              <div className={styles.cardMeta}>कमजोर विषय</div>
            </Link>
            <Link href="/tre4/history" className={styles.card} onPointerMove={tiltCard} onPointerLeave={resetTiltCard}>
              <div className={styles.cardLabel}>Attempts</div>
              <div className={styles.cardMeta}>पिछला स्कोर</div>
            </Link>
            <Link href="/tre4/revision" className={styles.card} onPointerMove={tiltCard} onPointerLeave={resetTiltCard}>
              <div className={styles.cardLabel}>Revision</div>
              <div className={styles.cardMeta}>गलत प्रश्न</div>
            </Link>
          </div>
          </div>

          {readyTopics.length > 0 && (
            <div>
              <div className={styles.sectionHead}>
                <h3 className={styles.groupTitle}>Topic practice · टॉपिक प्रैक्टिस</h3>
                <Link href="/tre4/topics" className={styles.cardFoot}>
                  सभी
                </Link>
              </div>
              <div className={styles.badges}>
                {readyTopics.map((topic) => (
                  <Link
                    key={topic.id}
                    href={`/tre4/topics?category=${topic.id}` as Route}
                    className={styles.badge}
                  >
                    {topic.label}
                    <span> {topic.testCount}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {subjects.length > 0 && (
            <div>
              <div className={styles.sectionHead}>
                <h3 className={styles.groupTitle}>Free subject tests · फ्री विषय टेस्ट</h3>
                <Link href="/tre4/subjects" className={styles.cardFoot}>
                  सभी
                </Link>
              </div>
              <div className={styles.badges}>
                {subjects.map((subject) => (
                  <Link
                    key={subject.slug}
                    href={`/tre4/subjects/${subject.slug}` as Route}
                    className={styles.badge}
                  >
                    {subject.label}
                    <span> {subject.testCount}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {recentTests.length > 0 && (
            <div>
              <div className={styles.sectionHead}>
                <h3 className={styles.groupTitle}>Older free tests · पुराने फ्री टेस्ट</h3>
                <Link href="/tre4/daily" className={styles.cardFoot}>
                  सभी
                </Link>
              </div>
              <div className={styles.list}>
                {recentTests.map((test) => (
                  <Link
                    key={test.slug}
                    href={`/tre4/${test.slug}/instructions`}
                    className={`${styles.card} ${styles.rowCard}`}
                    onPointerMove={tiltCard}
                    onPointerLeave={resetTiltCard}
                  >
                    <div className={styles.rowTop}>
                    <div>
                      <p className={styles.cardLabel}>{test.titleHi || test.title}</p>
                      <p className={styles.cardMeta}>
                        {test.subject} · {test.totalQuestions} प्रश्न · {test.durationMinutes} मिनट
                      </p>
                    </div>
                    <span className={styles.cardFoot}>खोलें</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
    </div>
  );
}
