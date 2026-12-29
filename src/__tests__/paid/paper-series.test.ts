import { describe, expect, it } from 'vitest';
import { paidSeriesHref, paperLevelFromSlug } from '@/content/exams/tre4/paper';
import { paperSeriesNumber, seriesPaperName, sortPaperSeries, withSeriesNumbersByLevel } from '@/lib/paid/paper-series';

describe('paper series listing', () => {
  it('reads the paper number from the generated topic', () => {
    expect(paperSeriesNumber('Class 11–12 Computer Science — Hindi — Paper 5')).toBe(5);
    expect(paperSeriesNumber('Class 11–12 Computer Science — Hindi — Paper 4')).toBe(4);
  });

  it('numbers one class and subject series from 1 in publish order', () => {
    const sorted = sortPaperSeries([
      { slug: 'paper-29', topic: 'Class 11–12 History — Hindi — Paper 29', publishedAt: '2026-12-28T21:40:00.000Z' },
      { slug: 'paper-28', topic: 'Class 11–12 History — Hindi — Paper 28', publishedAt: '2026-12-28T21:22:00.000Z' },
    ]);
    expect(sorted.map((paper) => paper.seriesNumber)).toEqual([1, 2]);
    expect(sorted.map((paper) => paper.slug)).toEqual(['paper-28', 'paper-29']);
  });

  it('keeps class series independent when numbering a mixed subject list', () => {
    const numbered = withSeriesNumbersByLevel([
      { slug: 'c11-b', paperLevel: 'CLASS_11_12', publishedAt: '2026-12-28T21:40:00.000Z' },
      { slug: 'c9-a', paperLevel: 'CLASS_9_10', publishedAt: '2026-12-28T20:00:00.000Z' },
      { slug: 'c11-a', paperLevel: 'CLASS_11_12', publishedAt: '2026-12-28T21:22:00.000Z' },
    ]);
    expect(numbered.find((paper) => paper.slug === 'c11-a')?.seriesNumber).toBe(1);
    expect(numbered.find((paper) => paper.slug === 'c11-b')?.seriesNumber).toBe(2);
    expect(numbered.find((paper) => paper.slug === 'c9-a')?.seriesNumber).toBe(1);
  });

  it('builds a bilingual series name with the class, subject, and series number', () => {
    expect(seriesPaperName({
      seriesNumber: 1,
      levelEn: 'Class 11–12',
      levelHi: 'वर्ग 11–12',
      subjectEn: 'History',
      subjectHi: 'इतिहास',
    })).toEqual({
      en: 'Class 11–12 History Paper 1',
      hi: 'वर्ग 11–12 इतिहास पेपर 1',
    });
  });

  it('builds a class-wise series path for a subject', () => {
    expect(paperLevelFromSlug('class-11-12')).toBe('CLASS_11_12');
    expect(paidSeriesHref('CLASS_11_12', 'computer-science')).toBe(
      '/paid/series/class-11-12/computer-science',
    );
  });
});
