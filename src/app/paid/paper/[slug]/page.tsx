import { notFound } from 'next/navigation';
import { getPublishedGeneratedAccessMeta } from '@/lib/paid/generated-access';
import { paperSeriesNumber } from '@/lib/paid/paper-series';
import { PaidPaperClient } from '@/components/paid/PaidPaperClient';

export const revalidate = 60;

export default async function PaidPaperDetailPage({ params }: { params: { slug: string } }) {
  let test: Awaited<ReturnType<typeof getPublishedGeneratedAccessMeta>> = null;
  try {
    test = await getPublishedGeneratedAccessMeta({ slug: params.slug });
  } catch {
    test = null;
  }
  if (!test || !test.isPaid) notFound();

  return (
    <PaidPaperClient
      slug={params.slug}
      paper={{
        slug: test.slug,
        subject: test.category,
        titleEn: test.titleEn,
        titleHi: test.titleHi,
        seriesNumber: paperSeriesNumber(test.topic),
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
