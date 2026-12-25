import { describe, it, expect } from 'vitest';
import { generateLoginCode, hashLoginCode, loginCodesMatch } from '@/lib/student/otp';
import { toGuestScore, recalculate } from '@/lib/exam/server-score';
import { tre4Tests } from '@/content/exams/tre4/tests';

describe('login codes', () => {
  it('generates a 6-digit code', () => {
    expect(generateLoginCode()).toMatch(/^\d{6}$/);
  });

  it('matches only the same email and code', () => {
    const secret = 'test-secret';
    const hash = hashLoginCode('student@example.com', '123456', secret);
    expect(loginCodesMatch(hash, hashLoginCode('student@example.com', '123456', secret))).toBe(true);
    expect(loginCodesMatch(hash, hashLoginCode('student@example.com', '000000', secret))).toBe(false);
  });
});

describe('guest score payload', () => {
  it('does not include correctOption', () => {
    const test = tre4Tests[0];
    const startedAt = new Date('2026-08-19T10:00:00.000Z');
    const submittedAt = new Date('2026-08-19T10:05:00.000Z');
    const answers = Object.fromEntries(test.questions.map((q) => [q.id, 'A' as const]));
    const scored = recalculate(test, answers, startedAt, submittedAt);
    expect('error' in scored).toBe(false);
    if ('error' in scored) return;
    const guest = toGuestScore(scored);
    for (const answer of guest.answers) {
      expect(answer).not.toHaveProperty('correctOption');
    }
  });
});
