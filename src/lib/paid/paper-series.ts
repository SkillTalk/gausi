/**
 * Paper-series helpers for public paid listings.
 * Display numbers are sequential inside one class and subject series.
 */

export function paperSeriesNumber(topic: string | null | undefined): number | null {
  const match = topic?.match(/Paper\s+(\d+)/i);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export function sortPaperSeries<T extends { topic?: string | null; publishedAt?: string | null; slug?: string }>(
  papers: T[],
): Array<T & { seriesNumber: number }> {
  return [...papers]
    .sort((a, b) => {
      const byDate = (a.publishedAt ?? '').localeCompare(b.publishedAt ?? '');
      if (byDate !== 0) return byDate;
      return (a.slug ?? '').localeCompare(b.slug ?? '');
    })
    .map((paper, index) => ({ ...paper, seriesNumber: index + 1 }));
}

export function seriesNumberForSlug<T extends { slug: string; topic?: string | null; publishedAt?: string | null }>(
  papers: T[],
  slug: string,
): number | null {
  return sortPaperSeries(papers).find((paper) => paper.slug === slug)?.seriesNumber ?? null;
}

/** Number papers inside each class level, so Class 11–12 History starts at Paper 1. */
export function withSeriesNumbersByLevel<T extends {
  slug: string;
  paperLevel?: string | null;
  topic?: string | null;
  publishedAt?: string | null;
}>(papers: T[]): Array<T & { seriesNumber: number }> {
  const groups = new Map<string, T[]>();
  for (const paper of papers) {
    const key = paper.paperLevel ?? '';
    const group = groups.get(key) ?? [];
    group.push(paper);
    groups.set(key, group);
  }

  const numbers = new Map<string, number>();
  for (const group of groups.values()) {
    for (const paper of sortPaperSeries(group)) {
      numbers.set(paper.slug, paper.seriesNumber);
    }
  }

  return papers.map((paper) => ({
    ...paper,
    seriesNumber: numbers.get(paper.slug) ?? 1,
  }));
}

export function seriesPaperName(opts: {
  seriesNumber: number;
  levelEn?: string | null;
  levelHi?: string | null;
  subjectEn?: string | null;
  subjectHi?: string | null;
}): { en: string; hi: string } {
  const subjectEn = opts.subjectEn?.trim() || '';
  const subjectHi = opts.subjectHi?.trim() || subjectEn;
  const levelEn = opts.levelEn?.trim();
  const levelHi = opts.levelHi?.trim();
  const class15 = !subjectEn || subjectEn === 'Class 1–5' || subjectEn === 'General Studies';
  if (class15 && levelEn) {
    return {
      en: `${levelEn} Full Paper ${opts.seriesNumber}`,
      hi: `${levelHi || levelEn} पूर्ण पेपर ${opts.seriesNumber}`,
    };
  }
  return {
    en: `${levelEn ? `${levelEn} ` : ''}${subjectEn || 'TRE 4'} Paper ${opts.seriesNumber}`,
    hi: `${levelHi ? `${levelHi} ` : ''}${subjectHi || subjectEn || 'TRE 4'} पेपर ${opts.seriesNumber}`,
  };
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
