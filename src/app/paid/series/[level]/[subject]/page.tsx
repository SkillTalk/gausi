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
import { CinematicPage } from '@/components/home/CinematicPage';
import styles from '@/components/home/cinematic-home-demo.module.css';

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
    <CinematicPage
      kicker={`${levelLabel.en} · ${levelLabel.hi}`}
      title={`${levelLabel.en} ${subject.label} Test Series`}
      subtitle={`${levelLabel.hi} ${subject.labelHi} टेस्ट सीरीज`}
      lead={
        series.length > 0
          ? `${series.length} ${series.length === 1 ? 'paper' : 'papers'} · हर पेपर ${FULL_PAPER_QUESTIONS} प्रश्न · ${FULL_PAPER_MINUTES} मिनट · ${FULL_PAPER_MARKS} अंक`
          : 'Papers for this subject are coming soon. इस विषय के पेपर जल्द आएंगे।'
      }
      backHref="/"
      backLabel={`← ${levelLabel.en} · ${levelLabel.hi}`}
    >
      {series.length > 0 ? (
        <div className={styles.list}>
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
                className={`${styles.card} ${styles.rowCard}`}
              >
                <div className={styles.rowTop}>
                  <div>
                    <p className={styles.kicker}>Paper {paper.seriesNumber} of {series.length}</p>
                    <h2 className={styles.cardLabel}>{name.en}</h2>
                    <p className={styles.cardMeta}>{name.hi}</p>
                    <p className={styles.cardMeta}>
                      {difficultyLabelHi(paper.difficultyLabel)}
                      {languageLabelHi(paper.paperLanguage) ? ` · ${languageLabelHi(paper.paperLanguage)}` : ''}
                      {' · '}
                      {paper.totalQuestions} questions · {FULL_PAPER_MARKS} marks · {paper.durationMinutes} min
                    </p>
                  </div>
                  <div>
                    <p className={styles.cardFoot}>₹{(paper.pricePaise / 100).toFixed(0)}</p>
                    <p className={styles.cardFoot}>Open paper · खोलें</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className={styles.panel}>
          <p className={styles.lead}>इस विषय की टेस्ट सीरीज अभी उपलब्ध नहीं है।</p>
        </div>
      )}
    </CinematicPage>
  );
}
