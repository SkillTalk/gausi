import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { Route } from 'next';
import {
  FULL_PAPER_MARKS,
  FULL_PAPER_MINUTES,
  FULL_PAPER_QUESTIONS,
  PAPER_LEVEL_LABELS,
  PAPER_LEVEL_SLUGS,
  PAPER_LEVELS,
  paperLevelFromSlug,
} from '@/content/exams/tre4/paper';
import { tre4PublicSubjectSeries, tre4SubjectsBySlug } from '@/content/exams/tre4/subjects';
import { getPublishedPaidPapers } from '@/lib/test-provider';
import {
  difficultyLabelHi,
  languageLabelHi,
  seriesPaperName,
  sortPaperSeries,
} from '@/lib/paid/paper-series';
import { CinematicPage } from '@/components/home/CinematicPage';
import { PaidPaperOpenLink } from '@/components/paid/PaidPaperOpenLink';
import styles from '@/components/home/cinematic-home-demo.module.css';
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo';

export const revalidate = 300;

type Props = { params: { level: string; subject: string } };

export function generateStaticParams() {
  return PAPER_LEVELS.flatMap((level) =>
    tre4PublicSubjectSeries
      .filter((subject) => (level === 'CLASS_1_5' ? subject.slug === 'class-1-5' : subject.slug !== 'class-1-5'))
      .map((subject) => ({
        level: PAPER_LEVEL_SLUGS[level],
        subject: subject.slug,
      })),
  );
}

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

  return pageMetadata({
    title: `${PAPER_LEVEL_LABELS[level].en} ${subject.label} Mock Test`,
    description: `Paid BPSC TRE 4 ${PAPER_LEVEL_LABELS[level].en} ${subject.label} full papers. 150 questions, 150 marks, 150 minutes.`,
    path: `/paid/series/${params.level}/${params.subject}`,
  });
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
    <>
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'BPSC TRE 4 Mock Test', path: '/tre4' },
            { name: levelLabel.en, path: `/tre4/class/${params.level}` },
            { name: `${levelLabel.en} ${subject.label}`, path: `/paid/series/${params.level}/${params.subject}` },
          ]),
        ),
      }}
    />
    <CinematicPage
      kicker={`${levelLabel.en} · ${levelLabel.hi}`}
      title={`${levelLabel.en} ${subject.label} Test Series`}
      subtitle={`${levelLabel.hi} ${subject.labelHi} टेस्ट सीरीज`}
      lead={
        series.length > 0
          ? `${series.length} ${series.length === 1 ? 'paper' : 'papers'} · हर पेपर ${FULL_PAPER_QUESTIONS} प्रश्न · ${FULL_PAPER_MINUTES} मिनट · ${FULL_PAPER_MARKS} अंक`
          : 'Papers for this subject are coming soon. इस विषय के पेपर जल्द आएंगे।'
      }
      backHref={`/tre4/class/${params.level}`}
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
              <PaidPaperOpenLink
                key={paper.slug}
                slug={paper.slug}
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
              </PaidPaperOpenLink>
            );
          })}
        </div>
      ) : (
        <div className={styles.panel}>
          <p className={styles.lead}>इस विषय की टेस्ट सीरीज अभी उपलब्ध नहीं है।</p>
        </div>
      )}
    </CinematicPage>
    </>
  );
}
