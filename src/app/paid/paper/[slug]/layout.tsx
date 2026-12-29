import type { Metadata } from 'next';
import { getPublishedGeneratedAccessMeta } from '@/lib/paid/generated-access';
import { seriesNumberForSlug, seriesPaperName } from '@/lib/paid/paper-series';
import { getPublishedPaidPapers } from '@/lib/test-provider';
import { PAPER_LEVEL_LABELS, type PaperLevel } from '@/content/exams/tre4/paper';
import { tre4SubjectsByCategory } from '@/content/exams/tre4/subjects';

type Props = { params: { slug: string }; children: React.ReactNode };

function isPaperLevel(value: string | null): value is PaperLevel {
  return value === 'CLASS_1_5' || value === 'CLASS_6_8' || value === 'CLASS_9_10' || value === 'CLASS_11_12';
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const test = await getPublishedGeneratedAccessMeta({ slug: params.slug });
  if (!test || !test.isPaid) {
    return { title: 'Paid TRE 4 Paper' };
  }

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

  return {
    title: `${paperLabel} Mock Test`,
    description: `Paid BPSC TRE 4 ${levelLabel} ${test.category} full paper. ${test.totalQuestions} questions, ${test.durationMinutes} minutes, Hindi and English.`,
    alternates: { canonical: `/paid/paper/${params.slug}` },
  };
}

export default function PaidPaperLayout({ children }: Props) {
  return children;
}
