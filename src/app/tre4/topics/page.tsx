import type { Metadata } from 'next';
import { tre4TopicGroups } from '@/content/exams/tre4/topics';
import { tre4Tests } from '@/content/exams/tre4/tests';
import { getPublishedDbTests } from '@/lib/test-provider';
import { getDbTestsForGroup, buildStaticSlugSet, type DbTopicTest } from '@/lib/topics-merge';
import { CinematicTopicsPage } from '@/components/tre4/CinematicTopicsPage';

// ISR TTL 60 s. The page also uses searchParams (category filter) which
// means it renders dynamically per query string, but the underlying
// getPublishedDbTests() data is served from the tagged unstable_cache
// and invalidated immediately when a test is published or archived.
export const revalidate = 60;

// Set of valid category IDs (group.id values) for quick lookup.
const VALID_CATEGORY_IDS = new Set(tre4TopicGroups.map((g) => g.id));

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}): Promise<Metadata> {
  const params = await searchParams;
  const categoryId = params.category?.trim() ?? '';
  const group = VALID_CATEGORY_IDS.has(categoryId)
    ? tre4TopicGroups.find((g) => g.id === categoryId)
    : null;

  if (group) {
    return {
      title: `BPSC TRE 4 ${group.label} Practice`,
      description: `Practice BPSC TRE 4 ${group.label} topic-wise MCQs in Hindi and English.`,
      alternates: { canonical: '/tre4/topics' },
    };
  }
  return {
    title: 'BPSC TRE 4 Topic-wise Practice',
    description:
      'Practice BPSC TRE 4 topic-wise: History, Geography, Science, Mathematics and more in Hindi & English.',
    alternates: { canonical: '/tre4/topics' },
  };
}

export default async function TopicsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = await searchParams;
  const categoryId = params.category?.trim() ?? '';

  // Resolve which group(s) to display.
  // Valid category → show only that group.
  // Invalid or absent → show all groups.
  const filteredGroup = VALID_CATEGORY_IDS.has(categoryId)
    ? tre4TopicGroups.find((g) => g.id === categoryId) ?? null
    : null;
  const visibleGroups = filteredGroup ? [filteredGroup] : tre4TopicGroups;

  // ── Static: map topicId → first static test slug ─────────────────────────
  const topicTestMap: Record<string, string> = {};
  for (const t of tre4Tests) {
    if (!topicTestMap[t.topicId]) topicTestMap[t.topicId] = t.slug;
  }

  // Slugs already shown by static topic cards — used to deduplicate DB tests.
  const staticSlugs = buildStaticSlugSet(tre4Tests);

  // ── DB: fetch all PUBLISHED tests for this exam ──────────────────────────
  let dbTests: DbTopicTest[] = [];
  try {
    const rows = await getPublishedDbTests({ exam: 'BPSC TRE 4' });
    dbTests = rows.map((r) => ({
      slug: r.slug,
      category: r.subject, // getPublishedDbTests maps DB `category` → `subject`
      title: r.title,
      titleHi: r.titleHi,
      topicId: r.topicId,
    }));
  } catch {
    // DB unavailable — topics page degrades gracefully to static-only.
  }

  const groups = visibleGroups.map((group) => ({
    ...group,
    dynamicTests: getDbTestsForGroup(dbTests, group.dbCategory ?? group.label, staticSlugs),
  }));

  return (
    <CinematicTopicsPage
      groups={groups}
      topicTestMap={topicTestMap}
      filteredLabel={filteredGroup?.label ?? null}
      filteredLabelHi={filteredGroup?.labelHi ?? null}
    />
  );
}
