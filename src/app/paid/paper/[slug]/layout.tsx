import type { Metadata } from 'next';
import { getPublishedGeneratedAccessMeta } from '@/lib/paid/generated-access';
import { seriesNumberForSlug, seriesPaperName } from '@/lib/paid/paper-series';
import { getPublishedPaidPapers } from '@/lib/test-provider';
import { PAPER_LEVEL_LABELS, PAPER_LEVEL_SLUGS, type PaperLevel } from '@/content/exams/tre4/paper';
import { tre4SubjectsByCategory } from '@/content/exams/tre4/subjects';
import { siteConfig } from '@/content/site';
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo';

type Props = { params: { slug: string }; children: React.ReactNode };

function isPaperLevel(value: string | null): value is PaperLevel {
  return value === 'CLASS_1_5' || value === 'CLASS_6_8' || value === 'CLASS_9_10' || value === 'CLASS_11_12';
}

async function loadPaidPaperSeo(slug: string) {
  const test = await getPublishedGeneratedAccessMeta({ slug });
  if (!test || !test.isPaid) return null;

  let seriesNumber: number | null = null;
  try {
    const siblings = await getPublishedPaidPapers({ exam: 'BPSC TRE 4', category: test.category });
    seriesNumber = seriesNumberForSlug(
      siblings.filter((paper) => paper.paperLevel === test.paperLevel),
      test.slug,
    );
  } catch {
    seriesNumber = null;
  }

  const levelLabel = isPaperLevel(test.paperLevel) ? PAPER_LEVEL_LABELS[test.paperLevel].en : 'TRE 4';
  const subjectInfo = tre4SubjectsByCategory[test.category];
  const paperLabel = seriesNumber
    ? seriesPaperName({
        seriesNumber,
        levelEn: levelLabel,
        subjectEn: test.paperLevel === 'CLASS_1_5' ? 'Class 1–5' : subjectInfo?.label ?? test.category,
        subjectHi: test.paperLevel === 'CLASS_1_5' ? 'वर्ग 1–5' : subjectInfo?.labelHi ?? test.category,
      }).en
    : test.titleEn;

  return { test, paperLabel, levelLabel, subjectInfo, seriesNumber };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const seo = await loadPaidPaperSeo(params.slug);
  if (!seo) return { title: 'Paid TRE 4 Paper' };

  return pageMetadata({
    title: `${seo.paperLabel} Mock Test`,
    description: `Paid BPSC TRE 4 ${seo.levelLabel} ${seo.test.category} full paper. ${seo.test.totalQuestions} questions, ${seo.test.durationMinutes} minutes, Hindi and English.`,
    path: `/paid/paper/${params.slug}`,
  });
}

export default async function PaidPaperLayout({ params, children }: Props) {
  const seo = await loadPaidPaperSeo(params.slug);
  const base = siteConfig.url.replace(/\/$/, '');
  const seriesPath =
    seo && isPaperLevel(seo.test.paperLevel) && seo.subjectInfo
      ? `/paid/series/${PAPER_LEVEL_SLUGS[seo.test.paperLevel]}/${seo.subjectInfo.slug}`
      : '/paid';

  return (
    <>
      {seo ? (
        <>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'Product',
                name: seo.paperLabel,
                description: `Paid BPSC TRE 4 ${seo.levelLabel} ${seo.test.category} full paper. ${seo.test.totalQuestions} questions, ${seo.test.durationMinutes} minutes.`,
                brand: { '@type': 'Brand', name: 'GAUSI' },
                offers: {
                  '@type': 'Offer',
                  priceCurrency: 'INR',
                  price: (seo.test.pricePaise / 100).toFixed(2),
                  availability: 'https://schema.org/InStock',
                  url: `${base}/paid/paper/${params.slug}`,
                },
              }),
            }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(
                breadcrumbJsonLd([
                  { name: 'Home', path: '/' },
                  { name: 'Paid Papers', path: '/paid' },
                  { name: `${seo.levelLabel} ${seo.subjectInfo?.label ?? seo.test.category}`, path: seriesPath },
                  { name: seo.paperLabel, path: `/paid/paper/${params.slug}` },
                ]),
              ),
            }}
          />
        </>
      ) : null}
      {children}
    </>
  );
}
