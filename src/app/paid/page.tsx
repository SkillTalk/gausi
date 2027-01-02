import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { db } from '@/lib/db';
import { PAPER_LEVEL_LABELS, PAPER_LEVELS, paidSeriesHref, type PaperLevel } from '@/content/exams/tre4/paper';
import { tre4SubjectSeries, tre4SubjectsByCategory } from '@/content/exams/tre4/subjects';
import { seriesPaperName, withSeriesNumbersByLevel } from '@/lib/paid/paper-series';
import { getPublishedPaidPapers } from '@/lib/test-provider';
import { CinematicPage } from '@/components/home/CinematicPage';
import styles from '@/components/home/cinematic-home-demo.module.css';
import { pageMetadata } from '@/lib/seo';

export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: 'BPSC TRE 4 Paid Full Papers',
  description:
    'Paid BPSC TRE 4 full papers for Class 1–5, 6–8, 9–10 and 11–12. 150 questions, 150 marks, 150 minutes. Hindi and English.',
  path: '/paid',
});

function isPaperLevel(value: string | null): value is PaperLevel {
  return !!value && (PAPER_LEVELS as readonly string[]).includes(value);
}

export default async function PaidCatalogPage() {
  let papers: Awaited<ReturnType<typeof getPublishedPaidPapers>> = [];
  let legacy: Array<{
    slug: string;
    subject: string;
    titleEn: string;
    descriptionEn: string;
    pricePaise: number;
    durationMinutes: number;
    accessDays: number;
    _count: { questions: number };
  }> = [];

  try {
    const [publishedPapers, legacyPapers] = await Promise.all([
      getPublishedPaidPapers({ exam: 'BPSC TRE 4' }),
      db.paidTest.findMany({
        where: { status: 'PUBLISHED' },
        orderBy: { publishedAt: 'desc' },
        select: {
          slug: true,
          subject: true,
          titleEn: true,
          descriptionEn: true,
          pricePaise: true,
          durationMinutes: true,
          accessDays: true,
          _count: { select: { questions: true } },
        },
      }),
    ]);
    papers = publishedPapers;
    legacy = legacyPapers;
  } catch {
    papers = [];
    legacy = [];
  }

  const grouped = PAPER_LEVELS.map((level) => {
    const levelPapers = papers.filter((paper) => paper.paperLevel === level);
    const categories = [
      ...tre4SubjectSeries.map((subject) => subject.category),
      ...levelPapers
        .map((paper) => paper.subject)
        .filter((category, index, all) => all.indexOf(category) === index),
    ].filter((category, index, all) => all.indexOf(category) === index);

    return {
      level,
      groups: categories
        .map((category) => {
          const groupPapers = levelPapers.filter((paper) => paper.subject === category);
          const minPrice = groupPapers.length
            ? Math.min(...groupPapers.map((paper) => paper.pricePaise))
            : 0;
          return {
            category,
            slug: tre4SubjectsByCategory[category]?.slug ?? null,
            labelHi: tre4SubjectsByCategory[category]?.labelHi ?? category,
            paperCount: groupPapers.length,
            minPrice,
          };
        })
        .filter((group) => group.paperCount > 0),
    };
  }).filter((level) => level.groups.length > 0);

  const ungrouped = withSeriesNumbersByLevel(papers.filter((paper) => !isPaperLevel(paper.paperLevel)));

  return (
    <CinematicPage
      kicker="Paid full papers · पेड पूरे पेपर"
      title="BPSC TRE 4 Paid Full Papers"
      subtitle="Class-wise and subject-wise papers on the official 150 pattern."
      lead="Class-wise and subject-wise full papers: 150 questions, 150 marks, 150 minutes. पेड पूरे पेपर आधिकारिक पैटर्न पर हैं।"
    >
      {papers.length === 0 ? (
        <div className={styles.panel}>
          <p className={styles.lead}>अभी कोई पेड पूरा पेपर प्रकाशित नहीं है।</p>
        </div>
      ) : (
        <div className={styles.pageStack}>
          {grouped.map((level) => (
            <section key={level.level}>
              <h2 className={styles.groupTitle}>
                {PAPER_LEVEL_LABELS[level.level].en} · {PAPER_LEVEL_LABELS[level.level].hi}
              </h2>
              <div className={styles.pageGridTwo}>
                {level.groups.map((group) =>
                  group.slug ? (
                    <Link
                      key={group.category}
                      href={paidSeriesHref(level.level, group.slug) as Route}
                      className={styles.card}
                    >
                      <p className={styles.kicker}>{PAPER_LEVEL_LABELS[level.level].en}</p>
                      <h3 className={styles.cardLabel}>{group.category}</h3>
                      <p className={styles.cardMeta}>{group.labelHi}</p>
                      <p className={styles.cardFoot}>
                        {group.paperCount} {group.paperCount === 1 ? 'paper' : 'papers'} · ₹{(group.minPrice / 100).toFixed(0)} onwards · Open series
                      </p>
                    </Link>
                  ) : (
                    <div key={group.category} className={styles.card}>
                      <h3 className={styles.cardLabel}>{group.category}</h3>
                    </div>
                  ),
                )}
              </div>
            </section>
          ))}

          {ungrouped.length > 0 && (
            <section>
              <h2 className={styles.groupTitle}>अन्य पेपर</h2>
              <div className={styles.list}>
                {ungrouped.map((test) => (
                  <Link key={test.slug} href={`/paid/paper/${test.slug}`} className={`${styles.card} ${styles.rowCard}`}>
                    <p className={styles.kicker}>{test.subject}</p>
                    <h3 className={styles.cardLabel}>
                      {seriesPaperName({
                        seriesNumber: test.seriesNumber,
                        subjectEn: tre4SubjectsByCategory[test.subject]?.label ?? test.subject,
                        subjectHi: tre4SubjectsByCategory[test.subject]?.labelHi ?? test.subject,
                      }).en}
                    </h3>
                    <p className={styles.cardMeta}>
                      ₹{(test.pricePaise / 100).toFixed(0)} · {test.totalQuestions} प्रश्न · {test.durationMinutes} मिनट
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {legacy.length > 0 && (
        <section>
          <h2 className={styles.groupTitle}>पुराने सब्जेक्टिव टेस्ट</h2>
          <div className={styles.list}>
            {legacy.map((test) => (
              <Link key={test.slug} href={`/paid/${test.slug}`} className={`${styles.card} ${styles.rowCard}`}>
                <p className={styles.kicker}>{test.subject}</p>
                <h3 className={styles.cardLabel}>{test.titleEn}</h3>
                {test.descriptionEn && <p className={styles.cardMeta}>{test.descriptionEn}</p>}
                <p className={styles.cardFoot}>
                  ₹{(test.pricePaise / 100).toFixed(0)} · {test._count.questions} प्रश्न · {test.durationMinutes} मिनट · {test.accessDays} दिन एक्सेस
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </CinematicPage>
  );
}
