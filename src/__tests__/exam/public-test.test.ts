import { describe, it, expect } from 'vitest';
import { tre4Tests } from '@/content/exams/tre4/tests';
import { toPublicExamTest } from '@/lib/exam/public-test';

describe('toPublicExamTest', () => {
  it('omits the answer key and explanations', () => {
    const source = tre4Tests[0];
    const pub = toPublicExamTest(source);

    expect(pub.questions).toHaveLength(source.questions.length);
    for (const q of pub.questions) {
      expect(q).not.toHaveProperty('correctOption');
      expect(q.hi).not.toHaveProperty('explanation');
      expect(q.en).not.toHaveProperty('explanation');
      expect(q.hi.question).toBeTruthy();
      expect(q.hi.options.A).toBeTruthy();
    }
  });
});
