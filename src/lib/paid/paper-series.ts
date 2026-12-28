/**
 * Paper-series helpers for public paid listings.
 * A series number comes from the generated topic, e.g. "Paper 5".
 */

export function paperSeriesNumber(topic: string | null | undefined): number | null {
  const match = topic?.match(/Paper\s+(\d+)/i);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export function sortPaperSeries<T extends { topic?: string | null; publishedAt?: string | null }>(
  papers: T[],
): Array<T & { seriesNumber: number }> {
  const numbered: Array<T & { seriesNumber: number }> = [];
  const unnumbered: T[] = [];

  for (const paper of papers) {
    const seriesNumber = paperSeriesNumber(paper.topic);
    if (seriesNumber == null) unnumbered.push(paper);
    else numbered.push({ ...paper, seriesNumber });
  }

  const nextNumber = numbered.reduce((max, paper) => Math.max(max, paper.seriesNumber), 0);
  unnumbered
    .sort((a, b) => (a.publishedAt ?? '').localeCompare(b.publishedAt ?? ''))
    .forEach((paper, index) => {
      numbered.push({ ...paper, seriesNumber: nextNumber + index + 1 });
    });

  return numbered.sort((a, b) => {
    if (a.seriesNumber !== b.seriesNumber) return a.seriesNumber - b.seriesNumber;
    return (a.publishedAt ?? '').localeCompare(b.publishedAt ?? '');
  });
}

export function languageLabelHi(language: string | null | undefined): string | null {
  if (language === 'Hindi') return 'हिंदी';
  if (language === 'Urdu') return 'उर्दू';
  if (language === 'Bangla') return 'बांग्ला';
  return language ?? null;
}

export function difficultyLabelHi(difficulty: string): string {
  switch (difficulty) {
    case 'Beginner':
      return 'शुरुआती';
    case 'Easy':
      return 'आसान';
    case 'Moderate':
      return 'मध्यम';
    case 'Hard':
      return 'कठिन';
    case 'Very Hard':
      return 'बहुत कठिन';
    case 'Mixed':
      return 'मिश्रित';
    default:
      return difficulty;
  }
}
