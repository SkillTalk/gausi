/**
 * Loads previously generated full-paper questions for one uniqueness series.
 * Incomplete GENERATING/DRAFT papers are excluded so a stopped attempt cannot
 * block the next paper or force extra GPT replacement calls.
 *
 * Server-only. Never import in client components.
 */

import { db } from '@/lib/db';
import type { BankQuestion } from '@/lib/admin/question-uniqueness';

export async function loadSeriesQuestionBank(opts: {
  exam: string;
  paperLevel: string;
  category: string;
  excludeTestId?: string;
}): Promise<BankQuestion[]> {
  const rows = await db.generatedQuestion.findMany({
    where: {
      test: {
        exam: opts.exam,
        paperFormat: 'FULL_PAPER',
        paperLevel: opts.paperLevel,
        category: opts.category,
        status: { in: ['GENERATED', 'VALIDATING', 'VALIDATION_FAILED', 'READY', 'SCHEDULED', 'PUBLISHED'] },
        ...(opts.excludeTestId ? { id: { not: opts.excludeTestId } } : {}),
      },
    },
    orderBy: { createdAt: 'desc' },
    select: {
      category: true,
      questionEn: true,
      questionHi: true,
      optionAEn: true,
      optionBEn: true,
      optionCEn: true,
      optionDEn: true,
      correctOption: true,
    },
  });

  return rows;
}
