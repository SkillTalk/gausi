import type { ExamTest, OptionKey } from '@/types/exam';

/** Question shown during a timed mock: stem and options only. */
export type PublicQuestion = {
  id: string;
  category: string;
  hi: { question: string; options: Record<OptionKey, string> };
  en: { question: string; options: Record<OptionKey, string> };
};

export type PublicExamTest = Omit<ExamTest, 'questions'> & {
  questions: PublicQuestion[];
};

/**
 * Removes the answer key and explanations before a test is sent to the browser.
 * Scoring stays on the server. The key is returned only with a saved attempt.
 */
export function toPublicExamTest(test: ExamTest): PublicExamTest {
  return {
    ...test,
    questions: test.questions.map((q) => ({
      id: q.id,
      category: q.category,
      hi: { question: q.hi.question, options: q.hi.options },
      en: { question: q.en.question, options: q.en.options },
    })),
  };
}
