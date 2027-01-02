import type { Metadata } from 'next';
import { tre4TopicGroups } from '@/content/exams/tre4/topics';
import { tre4Tests } from '@/content/exams/tre4/tests';
import { getPublishedDbTests } from '@/lib/test-provider';
import { getDbTestsForGroup, buildStaticSlugSet, type DbTopicTest } from '@/lib/topics-merge';
import { CinematicTopicsPage } from '@/components/tre4/CinematicTopicsPage';
import { pageMetadata } from '@/lib/seo';

// ISR: category filter is applied on the client so this listing can stay cached.
export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: 'BPSC TRE 4 Topic-wise Practice',
  description:
    'Practice BPSC TRE 4 topic-wise: History, Geography, Science, Mathematics and more in Hindi & English.',
  path: '/tre4/topics',
});

export default async function TopicsPage() {
  const topicTestMap: Record<string, string> = {};
  for (const t of tre4Tests) {
    if (!topicTestMap[t.topicId]) topicTestMap[t.topicId] = t.slug;
  }

  const staticSlugs = buildStaticSlugSet(tre4Tests);

  let dbTests: DbTopicTest[] = [];
  try {
    const rows = await getPublishedDbTests({ exam: 'BPSC TRE 4' });
    dbTests = rows.map((r) => ({
      slug: r.slug,
      category: r.subject,
      title: r.title,
      titleHi: r.titleHi,
      topicId: r.topicId,
    }));
  } catch {
    // DB unavailable — topics page degrades gracefully to static-only.
  }

  const groups = tre4TopicGroups.map((group) => ({
    ...group,
    dynamicTests: getDbTestsForGroup(dbTests, group.dbCategory ?? group.label, staticSlugs),
  }));

  return <CinematicTopicsPage groups={groups} topicTestMap={topicTestMap} />;
}
