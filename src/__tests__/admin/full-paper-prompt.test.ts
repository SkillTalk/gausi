import { describe, expect, it } from 'vitest';
import { buildFullPaperBatches } from '@/content/exams/tre4/paper';
import {
  PROMPT_AVOID_LIMIT,
  buildBatchUserPrompt,
  buildReplacementUserPrompt,
} from '@/lib/admin/full-paper-prompt';
import type { BankQuestion } from '@/lib/admin/question-uniqueness';
import type { AIQuestion } from '@/types/generated-test';

const batches = buildFullPaperBatches('CLASS_11_12', 'Hindi', 'History');
const subjectBatch = batches.find((batch) => batch.part === 'SUBJECT');
if (!subjectBatch) throw new Error('History paper is missing a subject batch');

const input = {
  exam: 'BPSC TRE 4',
  paperLevel: 'CLASS_11_12' as const,
  difficulty: 'Hard',
};

function question(index: number, category = 'History'): AIQuestion {
  return {
    order: index,
    category,
    topic: 'History',
    difficulty: 'Hard',
    questionType: 'DIRECT',
    questionHi: `प्रश्न ${index}`,
    optionAHi: 'उत्तर',
    optionBHi: 'गलत',
    optionCHi: 'गलत',
    optionDHi: 'गलत',
    explanationHi: 'व्याख्या',
    questionEn: `Unique history fact number ${index} about a named event`,
    optionAEn: `Answer ${index}`,
    optionBEn: 'Wrong',
    optionCEn: 'Wrong',
    optionDEn: 'Wrong',
    explanationEn: 'Explanation',
    correctOption: 'A',
  };
}

function bankQuestion(index: number, category = 'History'): BankQuestion {
  return {
    category,
    questionEn: `Earlier series fact number ${index} about a named event`,
    questionHi: `पुराना प्रश्न ${index}`,
    optionAEn: `Series answer ${index}`,
    optionBEn: 'Wrong',
    optionCEn: 'Wrong',
    optionDEn: 'Wrong',
    correctOption: 'A',
  };
}

describe('full paper generation prompts', () => {
  it('keeps only a short same-part fact list in a later batch', () => {
    const prevQuestions = [
      question(1, 'Language — English'),
      ...Array.from({ length: 40 }, (_, index) => question(index + 2)),
    ];
    const seriesBank = [
      bankQuestion(1, 'Language — Hindi'),
      ...Array.from({ length: 40 }, (_, index) => bankQuestion(index + 2)),
    ];

    const prompt = buildBatchUserPrompt(
      subjectBatch,
      8,
      batches.length,
      input,
      prevQuestions,
      seriesBank,
    );

    expect(prompt).toContain('Difficulty: Hard');
    expect(prompt).toContain(subjectBatch.scope);
    expect(prompt).not.toContain('Unique history fact number 1 ');
    expect(prompt).not.toContain('Earlier series fact number 1 ');
    expect(prompt).not.toContain('Unique history fact number 2 ');
    expect(prompt).toContain('Unique history fact number 41 ');
    expect(prompt).toContain('Earlier series fact number 2 ');
    expect(prompt).not.toContain(`Earlier series fact number ${PROMPT_AVOID_LIMIT + 2} `);
    expect(prompt.match(/Unique history fact number/g)?.length).toBe(PROMPT_AVOID_LIMIT);
  });

  it('asks a replacement call for only the collided questions', () => {
    const prompt = buildReplacementUserPrompt(subjectBatch, input, 3, [
      {
        rejected: 'Who led the Champaran Satyagraha?',
        used: 'Who started the Champaran movement in 1917?',
      },
    ]);

    expect(prompt).toContain('REPLACEMENT TASK');
    expect(prompt).toContain('Who led the Champaran Satyagraha?');
    expect(prompt).toContain('Who started the Champaran movement in 1917?');
    expect(prompt).toContain('Generate exactly 3 unique bilingual MCQ questions');
    expect(prompt).not.toContain('ALREADY USED FACTS FROM THIS PAPER');
    expect(prompt).not.toContain('ALREADY USED FACTS FROM EARLIER PAPERS');
  });
});
