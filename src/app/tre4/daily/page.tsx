import type { Metadata } from 'next';
import { tre4Tests } from '@/content/exams/tre4/tests';
import { getPublishedDbTests } from '@/lib/test-provider';
import { CinematicDailyPage, type CinematicDailyTest } from '@/components/tre4/CinematicDailyPage';
import { pageMetadata } from '@/lib/seo';

// ISR: revalidate every 60 s. Data-level cache is invalidated immediately on publish/archive.
export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: 'BPSC TRE 4 Free Practice Tests',
  description:
    'Free BPSC TRE 4 practice tests by date. New mock questions every day for History, Geography, Science and more, in Hindi and English.',
  path: '/tre4/daily',
});

export default async function DailyTestsPage() {
  // Merge static tests with PUBLISHED DB tests
  const staticCards: CinematicDailyTest[] = tre4Tests.map((t) => ({
    id: t.id,
    slug: t.slug,
    date: t.date,
    title: t.title,
    titleHi: t.titleHi,
    subject: t.subject,
    difficulty: t.difficulty,
    totalQuestions: t.config.totalQuestions,
    durationMinutes: t.config.durationMinutes,
  }));

  let dbCards: CinematicDailyTest[] = [];
  try {
    const dbTests = await getPublishedDbTests({ exam: 'BPSC TRE 4' });
    dbCards = dbTests.map((t) => ({
      id: t.id,
      slug: t.slug,
      date: t.date,
      title: t.title,
      titleHi: t.titleHi,
      subject: t.subject,
      difficulty: t.difficulty,
      totalQuestions: t.totalQuestions,
      durationMinutes: t.durationMinutes,
    }));
  } catch {
    // DB unavailable — graceful degradation to static only
  }

  // Merge and deduplicate by slug, DB tests take precedence
  const allBySlug = new Map<string, CinematicDailyTest>();
  for (const t of staticCards) allBySlug.set(t.slug, t);
  for (const t of dbCards) allBySlug.set(t.slug, t);

  const sorted = [...allBySlug.values()].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  return <CinematicDailyPage tests={sorted} />;
}
