import { describe, expect, it } from 'vitest';
import {
  FULL_PAPER_MINUTES,
  FULL_PAPER_QUESTIONS,
  buildFullPaperBatches,
  fullPaperQuestionCount,
} from '@/content/exams/tre4/paper';

describe('TRE 4 full paper blueprint', () => {
  it('locks the official paper at 150 questions and 150 minutes', () => {
    expect(FULL_PAPER_QUESTIONS).toBe(150);
    expect(FULL_PAPER_MINUTES).toBe(150);
  });

  it('Class 1–5 is Language 30 + General Studies 120', () => {
    const batches = buildFullPaperBatches('CLASS_1_5', 'Hindi', 'General Studies');
    expect(fullPaperQuestionCount(batches)).toBe(150);
    expect(batches.filter((b) => b.part === 'LANGUAGE').reduce((s, b) => s + b.count, 0)).toBe(30);
    expect(batches.filter((b) => b.part === 'GENERAL_STUDIES').reduce((s, b) => s + b.count, 0)).toBe(120);
    expect(batches.filter((b) => b.part === 'SUBJECT')).toHaveLength(0);
  });

  it.each(['CLASS_6_8', 'CLASS_9_10', 'CLASS_11_12'] as const)(
    '%s is Language 30 + GS 40 + Subject 80',
    (level) => {
      const batches = buildFullPaperBatches(level, 'Urdu', 'Physics');
      expect(fullPaperQuestionCount(batches)).toBe(150);
      expect(batches.filter((b) => b.part === 'LANGUAGE').reduce((s, b) => s + b.count, 0)).toBe(30);
      expect(batches.filter((b) => b.part === 'GENERAL_STUDIES').reduce((s, b) => s + b.count, 0)).toBe(40);
      expect(batches.filter((b) => b.part === 'SUBJECT').reduce((s, b) => s + b.count, 0)).toBe(80);
    },
  );
});
