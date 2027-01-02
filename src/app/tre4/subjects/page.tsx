import type { Metadata } from 'next';
import Link from 'next/link';
import { tre4PublicSubjectSeries } from '@/content/exams/tre4/subjects';
import { getPublishedDbTests, getPublishedPaidPapers } from '@/lib/test-provider';
import { CinematicPage } from '@/components/home/CinematicPage';
import styles from '@/components/home/cinematic-home-demo.module.css';
import { pageMetadata } from '@/lib/seo';

export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: 'BPSC TRE 4 Subject-wise Tests',
  description: 'Practice BPSC TRE 4 subject-wise: Music, English, Computer Science, Hindi, Sanskrit and all specialist subjects in Hindi & English.',
  path: '/tre4/subjects',
});

export default async function SubjectsPage() {
  let dbTests: Awaited<ReturnType<typeof getPublishedDbTests>> = [];
  let paidPapers: Awaited<ReturnType<typeof getPublishedPaidPapers>> = [];
  try {
    [dbTests, paidPapers] = await Promise.all([
      getPublishedDbTests({ exam: 'BPSC TRE 4' }),
      getPublishedPaidPapers({ exam: 'BPSC TRE 4' }),
    ]);
  } catch { /* DB unavailable — degrade gracefully */ }

  const countByCategory = new Map<string, number>();
  for (const t of [...dbTests, ...paidPapers]) {
    countByCategory.set(t.subject, (countByCategory.get(t.subject) ?? 0) + 1);
  }

  return (
    <CinematicPage
      kicker="BPSC TRE 4 · All Subjects"
      title="BPSC TRE 4 Subject-wise Tests"
      subtitle="विषयवार टेस्ट हिंदी और English में।"
      lead="Subject papers for Music, English, Computer Science, Hindi and more. Tests numbered Test 1, Test 2 … in order of release."
      backHref="/tre4"
      backLabel="← BPSC TRE 4"
    >
      <div className={styles.pageGridTwo}>
        {tre4PublicSubjectSeries.map((subject) => {
          const count = countByCategory.get(subject.category) ?? 0;
          return (
            <Link
              key={subject.slug}
              href={`/tre4/subjects/${subject.slug}`}
              className={`${styles.card} ${count === 0 ? styles.muted : ''}`}
            >
              <p className={styles.kicker}>{subject.icon} {subject.labelHi}</p>
              <h2 className={styles.cardLabel}>{subject.label}</h2>
              <p className={styles.cardMeta}>{subject.labelHi}</p>
              <p className={styles.cardFoot}>
                {count > 0 ? `${count} test${count !== 1 ? 's' : ''}` : 'Coming soon · जल्द आएगा'}
              </p>
            </Link>
          );
        })}
      </div>

      <div className={styles.panel}>
        <p className={styles.kicker}>How it works</p>
        <p className={styles.lead}>
          Each subject has numbered tests (Test 1, Test 2 …) released over time.
          All questions are bilingual (Hindi & English) with detailed explanations.
        </p>
      </div>
    </CinematicPage>
  );
}
