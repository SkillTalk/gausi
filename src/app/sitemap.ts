import { MetadataRoute } from 'next';
import { siteConfig } from '@/content/site';
import { tre4Tests } from '@/content/exams/tre4/tests';
import { PAPER_LEVEL_SLUGS, paidSeriesHref, type PaperLevel } from '@/content/exams/tre4/paper';
import { tre4PublicSubjectSeries, tre4SubjectsByCategory } from '@/content/exams/tre4/subjects';
import { getPublishedDbTests, getPublishedPaidPapers } from '@/lib/test-provider';

function isPaperLevel(value: string | null): value is PaperLevel {
  return !!value && value in PAPER_LEVEL_SLUGS;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url.replace(/\/$/, '');
  const now = new Date().toISOString();

  const routes: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/tre4`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/tre4/daily`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/tre4/topics`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${base}/tre4/subjects`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${base}/paid`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    ...Object.values(PAPER_LEVEL_SLUGS).map((slug) => ({
      url: `${base}/tre4/class/${slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.85,
    })),
    ...tre4PublicSubjectSeries.map((subject) => ({
      url: `${base}/tre4/subjects/${subject.slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
    { url: `${base}/about`, lastModified: now, priority: 0.3 },
    { url: `${base}/contact`, lastModified: now, priority: 0.3 },
    { url: `${base}/privacy`, lastModified: now, priority: 0.2 },
    { url: `${base}/terms`, lastModified: now, priority: 0.2 },
    { url: `${base}/refund`, lastModified: now, priority: 0.2 },
  ];

  // Static test instruction pages — seeded first; their slugs become the dedup set.
  const seenSlugs = new Set<string>();
  for (const test of tre4Tests) {
    seenSlugs.add(test.slug);
    routes.push({
      url: `${base}/tre4/${test.slug}/instructions`,
      lastModified: test.date,
      changeFrequency: 'monthly',
      priority: 0.8,
    });
  }

  // DB-published test instruction pages.
  // Failure-safe: a DB outage must not break the entire sitemap.
  // Static routes are already appended above and will always be returned.
  try {
    const dbTests = await getPublishedDbTests({});
    for (const t of dbTests) {
      if (seenSlugs.has(t.slug)) continue; // deduplicate against static slugs
      seenSlugs.add(t.slug);
      routes.push({
        url: `${base}/tre4/${t.slug}/instructions`,
        lastModified: t.publishedAt,
        changeFrequency: 'monthly',
        priority: 0.8,
      });
    }
  } catch {
    // DB temporarily unavailable — static routes are still included above.
  }

  try {
    const paidPapers = await getPublishedPaidPapers({ exam: 'BPSC TRE 4' });
    const seenSeries = new Set<string>();

    for (const paper of paidPapers) {
      routes.push({
        url: `${base}/paid/paper/${paper.slug}`,
        lastModified: paper.publishedAt,
        changeFrequency: 'weekly',
        priority: 0.8,
      });

      if (!isPaperLevel(paper.paperLevel)) continue;
      const subject = tre4SubjectsByCategory[paper.subject];
      if (!subject) continue;

      const seriesPath = paidSeriesHref(paper.paperLevel, subject.slug);
      if (seenSeries.has(seriesPath)) continue;
      seenSeries.add(seriesPath);
      routes.push({
        url: `${base}${seriesPath}`,
        lastModified: paper.publishedAt,
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  } catch {
    // Paid catalog is optional for sitemap generation.
  }

  return routes;
}
