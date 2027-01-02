import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  PAPER_LEVEL_LABELS,
  PAPER_LEVEL_SLUGS,
  PAPER_LEVELS,
  paperLevelFromSlug,
} from '@/content/exams/tre4/paper';
import { getPublishedPaidPapers } from '@/lib/test-provider';
import { Tre4ClassLanding } from '@/components/tre4/Tre4ClassLanding';
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo';

export const revalidate = 300;

type Props = { params: { level: string } };

export function generateStaticParams() {
  return PAPER_LEVELS.map((level) => ({ level: PAPER_LEVEL_SLUGS[level] }));
}

export function generateMetadata({ params }: Props): Metadata {
  const level = paperLevelFromSlug(params.level);
  if (!level) return { title: 'BPSC TRE 4 Class Mock Test' };

  const label = PAPER_LEVEL_LABELS[level];
  return pageMetadata({
    title: `BPSC TRE 4 ${label.en} Mock Test`,
    description: `BPSC TRE 4 ${label.en} (${label.hi}) mock test for Bihar teacher exam. Full papers have 150 questions, 150 marks, and 150 minutes. Hindi and English.`,
    path: `/tre4/class/${params.level}`,
  });
}

export default async function Tre4ClassPage({ params }: Props) {
  const level = paperLevelFromSlug(params.level);
  if (!level) notFound();

  let paidPapers: Awaited<ReturnType<typeof getPublishedPaidPapers>> = [];
  try {
    paidPapers = await getPublishedPaidPapers({ exam: 'BPSC TRE 4' });
  } catch {
    paidPapers = [];
  }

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

  const label = PAPER_LEVEL_LABELS[level];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: 'Home', path: '/' },
              { name: 'BPSC TRE 4 Mock Test', path: '/tre4' },
              { name: label.en, path: `/tre4/class/${params.level}` },
            ]),
          ),
        }}
      />
      <Tre4ClassLanding papers={landingPapers} selectedSlug={params.level} />
    </>
  );
}
