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
import { CinematicPage } from '@/components/home/CinematicPage';
import styles from '@/components/home/cinematic-home-demo.module.css';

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
    <CinematicPage
      kicker="Bihar · BPSC TRE 4"
      title="BPSC TRE 4 Mock Test"
      subtitle="अपना वर्ग चुनें। हर पूरा पेपर 150 प्रश्न, 150 अंक और 150 मिनट का है।"
      lead={`Class-wise full papers for Class 1–5, 6–8, 9–10 and 11–12. ${FULL_PAPER_QUESTIONS} questions, ${FULL_PAPER_MARKS} marks, ${FULL_PAPER_MINUTES} minutes.`}
    >
        <div>
          <h2 className={styles.groupTitle}>Choose your class · अपना वर्ग चुनें</h2>
          <p className={styles.lead}>Select a class to open its papers. वर्ग चुनते ही उस वर्ग के पेपर खुलेंगे।</p>
          <div className={styles.grid}>
            {PAPER_LEVELS.map((level) => {
              const count = counts.get(level) ?? 0;
              const selected = selectedLevel === level;
              return (
                <Link
                  key={level}
                  href={`/tre4/class/${PAPER_LEVEL_SLUGS[level]}` as Route}
                  aria-current={selected ? 'page' : undefined}
                  className={`${styles.card} ${selected ? styles.cardSelected : ''}`}
                >
                  <p className={styles.cardLabel}>{PAPER_LEVEL_LABELS[level].hi}</p>
                  <p className={styles.cardMeta}>{PAPER_LEVEL_LABELS[level].en}</p>
                  <p className={styles.cardFoot}>
                    {count > 0 ? `${count} ${count === 1 ? 'paper' : 'papers'} · पेपर उपलब्ध` : 'Coming soon · जल्द आएगा'}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>

        {selectedLevel === 'CLASS_1_5' && (
          <div className={styles.list}>
            <h2 className={styles.groupTitle}>वर्ग 1–5 के पेपर</h2>
            {class15Papers.length > 0 ? (
              class15Papers.map((paper) => (
                <Link
                  key={paper.slug}
                  href={`/paid/paper/${paper.slug}` as Route}
                  className={`${styles.card} ${styles.rowCard}`}
                >
                  <div className={styles.rowTop}>
                    <div>
                      <p className={styles.cardLabel}>Paper {paper.seriesNumber} · पेपर {paper.seriesNumber}</p>
                      <p className={styles.cardMeta}>भाषा + सामान्य अध्ययन · 150 प्रश्न · 150 मिनट</p>
                    </div>
                    <span className={styles.cardFoot}>खोलें</span>
                  </div>
                </Link>
              ))
            ) : (
              <p className={styles.panel}>
                वर्ग 1–5 का पूरा पेपर जल्द आएगा। नीचे फ्री प्रैक्टिस से तैयारी जारी रख सकते हो।
              </p>
            )}
          </div>
        )}

        {selectedLevel && selectedLevel !== 'CLASS_1_5' && (
          <div className={styles.panel}>
            <h2 className={styles.groupTitle}>
              {PAPER_LEVEL_LABELS[selectedLevel].hi} के विषय
            </h2>
            <p className={styles.lead}>विषय चुनें। हर विषय पेपर 150 प्रश्न · 150 मिनट का है।</p>
            {subjectGroups.length > 0 && (
              <div className={styles.subjectGrid}>
                {subjectGroups.map((subject) => (
                  <Link
                    key={subject.slug}
                    href={paidSeriesHref(selectedLevel, subject.slug) as Route}
                    className={styles.card}
                  >
                    <p className={styles.cardLabel}>{subject.label}</p>
                    <p className={styles.cardMeta}>{subject.labelHi}</p>
                    <p className={styles.cardFoot}>{subject.papers.length} {subject.papers.length === 1 ? 'paper' : 'papers'} · Open series</p>
                  </Link>
                ))}
              </div>
            )}
            {comingSoonSubjects.length > 0 && (
              <details className="mt-4">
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

        {!selectedLevel && fullPapers.length > 0 && (
          <p className={styles.lead}>
            उपलब्ध पेपर:{' '}
            {Array.from(new Set(fullPapers.map((paper) => tre4SubjectsByCategory[paper.subject]?.labelHi ?? paper.subject))).join(' · ')}
          </p>
        )}
    </CinematicPage>
  );
}
