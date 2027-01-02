import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { tre4PublicSubjectSeries, tre4SubjectsBySlug } from '@/content/exams/tre4/subjects';
import { getPublishedDbTests, getPublishedPaidPapers } from '@/lib/test-provider';
import { PAPER_LEVEL_LABELS, PAPER_LEVELS, type PaperLevel } from '@/content/exams/tre4/paper';
import { paperSeriesNumber, seriesPaperName, withSeriesNumbersByLevel } from '@/lib/paid/paper-series';
import { CinematicPage } from '@/components/home/CinematicPage';
import styles from '@/components/home/cinematic-home-demo.module.css';
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo';

export const revalidate = 300;

type Props = { params: Promise<{ subject: string }> };

export function generateStaticParams() {
  return tre4PublicSubjectSeries.map((subject) => ({ subject: subject.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { subject: slug } = await params;
  const subjectInfo = tre4SubjectsBySlug[slug];
  if (!subjectInfo) return { title: 'Subject Tests — BPSC TRE 4' };

  return pageMetadata({
    title: `BPSC TRE 4 ${subjectInfo.label} Tests`,
    description: `Practice BPSC TRE 4 ${subjectInfo.label} (${subjectInfo.labelHi}) with numbered subject tests in Hindi & English. Detailed explanations for every question.`,
    path: `/tre4/subjects/${slug}`,
  });
}

export default async function SubjectTestListPage({ params }: Props) {
  const { subject: slug } = await params;
  const subjectInfo = tre4SubjectsBySlug[slug];
  if (!subjectInfo) notFound();

  let tests: Awaited<ReturnType<typeof getPublishedDbTests>> = [];
  let paidPapers: Awaited<ReturnType<typeof getPublishedPaidPapers>> = [];
  try {
    [tests, paidPapers] = await Promise.all([
      getPublishedDbTests({ exam: 'BPSC TRE 4', category: subjectInfo.category }),
      getPublishedPaidPapers({ exam: 'BPSC TRE 4', category: subjectInfo.category }),
    ]);
  } catch { /* DB unavailable */ }

  const numberedPaidPapers = withSeriesNumbersByLevel(paidPapers);
  const paidNumberBySlug = new Map(numberedPaidPapers.map((paper) => [paper.slug, paper.seriesNumber]));

  const sorted = [...tests, ...paidPapers].sort((a, b) => {
    const aNumber = a.isPaid ? paidNumberBySlug.get(a.slug) ?? null : paperSeriesNumber(a.topic);
    const bNumber = b.isPaid ? paidNumberBySlug.get(b.slug) ?? null : paperSeriesNumber(b.topic);
    if (aNumber != null && bNumber != null && aNumber !== bNumber) return aNumber - bNumber;
    return new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime();
  });

  return (
    <>
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Subject Tests', path: '/tre4/subjects' },
            { name: subjectInfo.label, path: `/tre4/subjects/${slug}` },
          ]),
        ),
      }}
    />
    <CinematicPage
      kicker={`${subjectInfo.icon} ${subjectInfo.labelHi}`}
      title={`BPSC TRE 4 ${subjectInfo.label} Tests`}
      subtitle={subjectInfo.labelHi}
      lead={
        sorted.length > 0
          ? `${sorted.length} test${sorted.length !== 1 ? 's' : ''} available · Bilingual (Hindi & English) · With explanations`
          : 'Tests coming soon — check back later'
      }
      backHref="/tre4/subjects"
      backLabel="← All Subjects"
    >
      {sorted.length === 0 ? (
        <div className={styles.panel}>
          <h2 className={styles.cardLabel}>{subjectInfo.label} tests are coming soon!</h2>
          <p className={styles.lead}>We&apos;re preparing high-quality questions for this subject. Check back in a few days.</p>
          <Link href="/tre4/subjects" className={styles.ghost}>
            ← Browse Other Subjects
          </Link>
        </div>
      ) : (
        <div className={styles.list}>
          {sorted.map((test, idx) => {
            const paidNumber = test.isPaid ? paidNumberBySlug.get(test.slug) ?? null : null;
            const displayNumber = paidNumber ?? paperSeriesNumber(test.topic) ?? idx + 1;
            const level = test.isPaid && (PAPER_LEVELS as readonly string[]).includes(test.paperLevel ?? '')
              ? PAPER_LEVEL_LABELS[test.paperLevel as PaperLevel]
              : null;
            const paidName = paidNumber
              ? seriesPaperName({
                  seriesNumber: paidNumber,
                  levelEn: level?.en,
                  levelHi: level?.hi,
                  subjectEn: subjectInfo.label,
                  subjectHi: subjectInfo.labelHi,
                })
              : null;
            return (
              <Link
                key={test.id}
                href={test.isPaid ? `/paid/paper/${test.slug}` : `/tre4/${test.slug}/instructions`}
                className={`${styles.card} ${styles.rowCard}`}
              >
                <div className={styles.rowTop}>
                  <div>
                    <p className={styles.kicker}>Test {displayNumber}</p>
                    <h2 className={styles.cardLabel}>
                      {paidName ? paidName.en : paperSeriesNumber(test.topic) ? `Paper ${paperSeriesNumber(test.topic)}` : test.title}
                    </h2>
                    <div className={styles.badges}>
                      <span className={styles.badge}>{test.difficulty}</span>
                      <span className={styles.badge}>{test.totalQuestions}Q · {test.durationMinutes} min</span>
                      {test.isPaid && (
                        <span className={styles.badge}>Paid · ₹{(test.pricePaise / 100).toFixed(0)}</span>
                      )}
                      <span className={styles.badge}>
                        {new Date(test.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                  </div>
                  <p className={styles.cardFoot}>{test.isPaid ? 'Unlock' : 'Start'}</p>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <div className={styles.freeRow}>
        <Link href="/tre4/subjects" className={styles.ghost}>← All Subjects</Link>
        <Link href="/tre4/topics" className={styles.ghost}>Topic-wise Practice</Link>
        <Link href="/tre4/daily" className={styles.ghost}>Daily Tests</Link>
      </div>
    </CinematicPage>
    </>
  );
}
