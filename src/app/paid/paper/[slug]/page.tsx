import { notFound } from 'next/navigation';
import { getPublishedGeneratedAccessMeta } from '@/lib/paid/generated-access';
import { seriesNumberForSlug } from '@/lib/paid/paper-series';
import { getPublishedPaidPapers } from '@/lib/test-provider';
import { PaidPaperClient } from '@/components/paid/PaidPaperClient';

export const revalidate = 300;

export async function generateStaticParams() {
  try {
    const papers = await getPublishedPaidPapers({ exam: 'BPSC TRE 4' });
    return papers.map((paper) => ({ slug: paper.slug }));
  } catch {
    return [];
  }
}

export default async function PaidPaperDetailPage({ params }: { params: { slug: string } }) {
  let test: Awaited<ReturnType<typeof getPublishedGeneratedAccessMeta>> = null;
  try {
    test = await getPublishedGeneratedAccessMeta({ slug: params.slug });
  } catch {
    test = null;
  }
  if (!test || !test.isPaid) notFound();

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

  return (
    <PaidPaperClient
      slug={params.slug}
      paper={{
        slug: test.slug,
        subject: test.category,
        titleEn: test.titleEn,
        titleHi: test.titleHi,
        seriesNumber,
        difficulty: test.difficulty,
        paperLanguage: test.paperLanguage,
        paperLevel: test.paperLevel,
        priceRupees: test.pricePaise / 100,
        durationMinutes: test.durationMinutes,
        accessDays: test.accessDays,
        questionCount: test.totalQuestions,
      }}
    />
  );
}
