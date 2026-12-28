import { describe, expect, it } from 'vitest';
import { paidSeriesHref, paperLevelFromSlug } from '@/content/exams/tre4/paper';
import { paperSeriesNumber, sortPaperSeries } from '@/lib/paid/paper-series';

describe('paper series listing', () => {
  it('reads the paper number from the generated topic', () => {
    expect(paperSeriesNumber('Class 11–12 Computer Science — Hindi — Paper 5')).toBe(5);
    expect(paperSeriesNumber('Class 11–12 Computer Science — Hindi — Paper 4')).toBe(4);
  });

  it('sorts one subject series by paper number, not publish time', () => {
    const sorted = sortPaperSeries([
      { slug: 'paper-5', topic: 'Class 11–12 Computer Science — Hindi — Paper 5', publishedAt: '2026-12-28T19:46:00.000Z' },
      { slug: 'paper-4', topic: 'Class 11–12 Computer Science — Hindi — Paper 4', publishedAt: '2026-12-28T16:43:00.000Z' },
    ]);
    expect(sorted.map((paper) => paper.seriesNumber)).toEqual([4, 5]);
    expect(sorted.map((paper) => paper.slug)).toEqual(['paper-4', 'paper-5']);
  });

  it('builds a class-wise series path for a subject', () => {
    expect(paperLevelFromSlug('class-11-12')).toBe('CLASS_11_12');
    expect(paidSeriesHref('CLASS_11_12', 'computer-science')).toBe(
      '/paid/series/class-11-12/computer-science',
    );
  });
});
