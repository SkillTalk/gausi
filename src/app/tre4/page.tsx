import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import { tre4Tests } from '@/content/exams/tre4/tests';
import { tre4TopicGroups } from '@/content/exams/tre4/topics';
import { getPublishedDbTests, getPublishedPaidPapers } from '@/lib/test-provider';
import { PAPER_LEVEL_LABELS, PAPER_LEVELS, type PaperLevel } from '@/content/exams/tre4/paper';
import { tre4SubjectsByCategory } from '@/content/exams/tre4/subjects';
import { seriesPaperName, withSeriesNumbersByLevel } from '@/lib/paid/paper-series';
import { RecentAttempts } from '@/components/RecentAttempts';
import { Tre4ClassLanding } from '@/components/tre4/Tre4ClassLanding';
import { Tre4ClassLandingClient } from '@/components/tre4/Tre4ClassLandingClient';
import { CandidateReach, candidateReachJsonLd } from '@/components/tre4/CandidateReach';
import { pageMetadata } from '@/lib/seo';
import styles from '@/components/home/cinematic-home-demo.module.css';

// ISR: revalidate every 60 s. Data-level cache in getPublishedDbTests
// is also tagged 'published-tests' and invalidated immediately on publish/archive.
export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: 'BPSC TRE 4 Mock Test — Class-wise Full Papers',
  description:
    'BPSC TRE 4 mock test for Bihar teacher exam. Choose Class 1–5, 6–8, 9–10 or 11–12. Full papers are 150 questions, 150 marks, 150 minutes.',
  path: '/tre4',
});

export default async function TRE4Page() {
  // Gather all published tests (static + DB), newest first
  type TestCard = {
    id: string; slug: string; date: string; title: string; titleHi: string;
    subject: string; totalQuestions: number; durationMinutes: number; difficulty: string;
  };

  let dbTests: TestCard[] = [];
  let paidPapers: Awaited<ReturnType<typeof getPublishedPaidPapers>> = [];
  try {
    [dbTests, paidPapers] = await Promise.all([
      getPublishedDbTests({ exam: 'BPSC TRE 4' }),
      getPublishedPaidPapers({ exam: 'BPSC TRE 4' }),
    ]);
  } catch { /* DB unavailable — graceful degradation */ }

  const staticCards: TestCard[] = tre4Tests.map((t) => ({
    id: t.id, slug: t.slug, date: t.date, title: t.title, titleHi: t.titleHi,
    subject: t.subject, totalQuestions: t.config.totalQuestions, durationMinutes: t.config.durationMinutes, difficulty: t.difficulty,
  }));

  const allBySlug = new Map<string, TestCard>();
  for (const t of staticCards) allBySlug.set(t.slug, t);
  for (const t of dbTests) allBySlug.set(t.slug, t);
  const allSorted = [...allBySlug.values()].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const latestTest = allSorted[0] ?? null;
  const recentTests = allSorted.slice(0, 5);
  const numberedPaidPapers = PAPER_LEVELS.flatMap((level) =>
    [...new Set(paidPapers.filter((paper) => paper.paperLevel === level).map((paper) => paper.subject))].flatMap((subject) =>
      withSeriesNumbersByLevel(
        paidPapers.filter((paper) => paper.paperLevel === level && paper.subject === subject),
      ),
    ),
  );
  const leftoverPaidPapers = withSeriesNumbersByLevel(
    paidPapers.filter((paper) => !(PAPER_LEVELS as readonly string[]).includes(paper.paperLevel ?? '')),
  );
  const paidPaperCards = [...numberedPaidPapers, ...leftoverPaidPapers];

  const landingPapers = paidPapers.map((paper) => ({
    slug: paper.slug,
    subject: paper.subject,
    paperLevel: paper.paperLevel,
    paperFormat: paper.paperFormat,
    totalQuestions: paper.totalQuestions,
    durationMinutes: paper.durationMinutes,
    topic: paper.topic,
    publishedAt: paper.publishedAt,
  }));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(candidateReachJsonLd()) }}
      />
      <Suspense fallback={<Tre4ClassLanding papers={landingPapers} />}>
        <Tre4ClassLandingClient papers={landingPapers} />
      </Suspense>
      <p className={`${styles.pageInner} ${styles.lead}`}>
        <Link href={'/tre4/class/class-1-5' as Route}>Class 1–5 mock test</Link>
        {' · '}
        <Link href={'/tre4/class/class-6-8' as Route}>Class 6–8 mock test</Link>
        {' · '}
        <Link href={'/tre4/class/class-9-10' as Route}>Class 9–10 mock test</Link>
        {' · '}
        <Link href={'/tre4/class/class-11-12' as Route}>Class 11–12 mock test</Link>
      </p>

      <div className={`${styles.pageInner} ${styles.pageStack}`}>

        {/* Today's test card */}
        {latestTest && (
          <section>
            <h2 className={styles.groupTitle}>New free test · नया फ्री टेस्ट</h2>
            <div className={`${styles.card} flex flex-col sm:flex-row items-start sm:items-center gap-4`}>
              <div className="h-16 w-16 shrink-0 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-2xl">
                📜
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap gap-2 mb-1">
                  <span className="text-xs font-bold text-brand-700 bg-brand-50 px-2 py-0.5 rounded-full">{latestTest.subject}</span>
                  <span className="text-xs font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded-full">{latestTest.difficulty}</span>
                </div>
                <h3 className={styles.cardLabel}>{latestTest.title}</h3>
                <p className={styles.cardMeta}>{latestTest.titleHi} · {latestTest.totalQuestions} प्रश्न · {latestTest.durationMinutes} मिनट</p>
              </div>
              <Link href={`/tre4/${latestTest.slug}/instructions`} className={styles.primary}>
                टेस्ट शुरू करें
              </Link>
            </div>
          </section>
        )}

        {paidPapers.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className={styles.groupTitle}>Paid full papers · पेड पूरे पेपर</h2>
              <Link href="/paid" className={styles.cardFoot}>All paid papers</Link>
            </div>
            <div className="flex flex-col gap-3">
              {paidPaperCards.map((test) => {
                const level = (PAPER_LEVELS as readonly string[]).includes(test.paperLevel ?? '')
                  ? PAPER_LEVEL_LABELS[test.paperLevel as PaperLevel]
                  : null;
                const subjectInfo = tre4SubjectsByCategory[test.subject];
                const name = seriesPaperName({
                  seriesNumber: test.seriesNumber,
                  levelEn: level?.en,
                  levelHi: level?.hi,
                  subjectEn: subjectInfo?.label ?? test.subject,
                  subjectHi: subjectInfo?.labelHi ?? test.subject,
                });
                return (
                <Link key={test.id} href={`/paid/paper/${test.slug}`} className={`${styles.card} ${styles.rowCard}`}>
                  <div className={styles.rowTop}>
                    <div>
                      <div className={styles.cardLabel}>{name.en}</div>
                      <div className={styles.cardMeta}>{name.hi}</div>
                      <div className={styles.cardMeta}>
                        {test.totalQuestions} प्रश्न · {test.durationMinutes} मिनट · ₹{(test.pricePaise / 100).toFixed(0)}
                      </div>
                    </div>
                    <span className={styles.cardFoot}>खोलें</span>
                  </div>
                </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Subjects */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className={styles.groupTitle}>Topic practice · टॉपिक प्रैक्टिस</h2>
            <Link href="/tre4/topics" className={styles.cardFoot}>सभी देखें</Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {tre4TopicGroups.map((group) => (
              <Link
                href={`/tre4/topics?category=${group.id}`}
                key={group.id}
                className={styles.card}
              >
                <div className={`mx-auto h-12 w-12 rounded-2xl bg-gradient-to-br ${group.color} flex items-center justify-center text-white font-bold text-lg mb-3`}>
                  {group.label[0]}
                </div>
                <div className={styles.cardLabel}>{group.label}</div>
                <div className={styles.cardMeta}>{group.labelHi}</div>
              </Link>
            ))}
          </div>
        </section>

        {/* Daily test list preview */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className={styles.groupTitle}>Recent free tests · हाल के फ्री टेस्ट</h2>
            <Link href="/tre4/daily" className={styles.cardFoot}>सभी टेस्ट</Link>
          </div>
          <div className="flex flex-col gap-3">
            {recentTests.map((test) => (
              <div key={test.id} className={`${styles.card} ${styles.rowCard}`}>
                <div className={styles.rowTop}>
                  <div>
                    <div className={styles.cardMeta}>
                      {new Date(test.date).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' })}
                    </div>
                    <div className={styles.cardLabel}>{test.titleHi || test.title}</div>
                    <div className={styles.cardMeta}>{test.totalQuestions} प्रश्न · {test.durationMinutes} मिनट</div>
                  </div>
                  <Link href={`/tre4/${test.slug}/instructions`} className={styles.ghost}>
                    शुरू करें
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section>
          <h2 className={styles.groupTitle}>यहाँ प्रैक्टिस क्यों करें?</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { icon: '🌐', title: 'हिंदी + English', desc: 'टेस्ट के दौरान भाषा बदल सकते हो, जवाब और टाइमर नहीं रुकते।' },
              { icon: '⏱', title: 'असली परीक्षा टाइमर', desc: 'पेज रिफ्रेश होने पर भी टाइमर चलता रहता है।' },
              { icon: '📊', title: 'पूरा रिजल्ट', desc: 'स्कोर, सटीकता और टॉपिक के हिसाब से विश्लेषण।' },
              { icon: '🔄', title: 'गलत जवाब रिवीजन', desc: 'गलतियों को व्याख्या के साथ दोबारा देख सकते हो।' },
              { icon: '🗂', title: 'टॉपिक विश्लेषण', desc: 'हर टेस्ट के बाद पता चलता है कि किस विषय पर और मेहनत चाहिए।' },
              { icon: '📱', title: 'मोबाइल पर आसान', desc: 'किसी भी स्क्रीन पर पूरा टेस्ट दे सकते हो।' },
            ].map((f) => (
              <div key={f.title} className={styles.card}>
                <div className="text-2xl mb-2">{f.icon}</div>
                <div className={styles.cardLabel}>{f.title}</div>
                <p className={styles.cardMeta}>{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Recent attempts — client component, only renders if identity exists */}
        <RecentAttempts />

        {/* My Performance CTA */}
        <section>
          <div className={styles.panel}>
            <h2 className={styles.cardLabel}>मेरा प्रदर्शन</h2>
            <p className={styles.cardMeta}>अपने अटेम्प्ट देखें और रिवीजन लिस्ट संभालें।</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/tre4/history" className={styles.ghost}>अटेम्प्ट हिस्ट्री</Link>
              <Link href="/tre4/revision" className={styles.ghost}>रिवीजन लिस्ट</Link>
            </div>
          </div>
        </section>
      </div>
      <div className={styles.pageInner}>
        <CandidateReach />
      </div>
    </>
  );
}
