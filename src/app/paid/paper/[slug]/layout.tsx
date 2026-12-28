import type { Metadata } from 'next';
import { getPublishedGeneratedAccessMeta } from '@/lib/paid/generated-access';
import { paperSeriesNumber } from '@/lib/paid/paper-series';
import { PAPER_LEVEL_LABELS, type PaperLevel } from '@/content/exams/tre4/paper';

type Props = { params: { slug: string }; children: React.ReactNode };

function isPaperLevel(value: string | null): value is PaperLevel {
  return value === 'CLASS_1_5' || value === 'CLASS_6_8' || value === 'CLASS_9_10' || value === 'CLASS_11_12';
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const test = await getPublishedGeneratedAccessMeta({ slug: params.slug });
  if (!test || !test.isPaid) {
    return { title: 'Paid TRE 4 Paper' };
  }

  const seriesNumber = paperSeriesNumber(test.topic);
  const levelLabel = isPaperLevel(test.paperLevel) ? PAPER_LEVEL_LABELS[test.paperLevel].en : 'TRE 4';
  const paperLabel = seriesNumber ? `Paper ${seriesNumber}` : test.titleEn;

  return {
    title: `${levelLabel} ${test.category} ${paperLabel}`,
    description: `Paid BPSC TRE 4 ${levelLabel} ${test.category} full paper. ${test.totalQuestions} questions, ${test.durationMinutes} minutes.`,
    alternates: { canonical: `/paid/paper/${params.slug}` },
  };
}

export default function PaidPaperLayout({ children }: Props) {
  return children;
}
