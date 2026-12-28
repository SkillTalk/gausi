/**
 * Full-paper resume: a stopped generation must continue the same paper
 * instead of starting a new 150-question GPT run.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFindFirst = vi.fn();

vi.mock('@/lib/db', () => ({
  db: {
    generatedTest: {
      findFirst: (...args: unknown[]) => mockFindFirst(...args),
    },
  },
}));

import { findResumableFullPaper } from '@/lib/admin/full-paper-generation.service';
import type { FullPaperInput } from '@/lib/admin/full-paper-generation.service';

const INPUT: FullPaperInput = {
  exam: 'BPSC TRE 4',
  paperLevel: 'CLASS_11_12',
  language: 'Hindi',
  category: 'Computer Science',
  subjectLabel: 'Computer Science',
  topic: 'Class 11–12 Computer Science — Hindi — Paper 5',
  difficulty: 'Hard',
  isPaid: true,
  pricePaise: 900,
  accessDays: 30,
};

function paper(overrides: Record<string, unknown>) {
  return {
    id: 'paper-1',
    status: 'GENERATING',
    _count: { questions: 130 },
    ...overrides,
  };
}

describe('findResumableFullPaper', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('resumes the latest unfinished GENERATING paper with saved questions', async () => {
    mockFindFirst.mockResolvedValue(paper({ status: 'GENERATING', _count: { questions: 130 } }));
    await expect(findResumableFullPaper(INPUT)).resolves.toBe('paper-1');
    expect(mockFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          category: 'Computer Science',
          paperLevel: 'CLASS_11_12',
          paperLanguage: 'Hindi',
          difficulty: 'Hard',
        }),
        orderBy: { createdAt: 'desc' },
      }),
    );
  });

  it('resumes a DRAFT paper that stopped after some batches', async () => {
    mockFindFirst.mockResolvedValue(paper({ status: 'DRAFT', _count: { questions: 90 } }));
    await expect(findResumableFullPaper(INPUT)).resolves.toBe('paper-1');
  });

  it('starts a new paper after the latest matching paper is already published', async () => {
    mockFindFirst.mockResolvedValue(paper({ status: 'PUBLISHED', _count: { questions: 150 } }));
    await expect(findResumableFullPaper(INPUT)).resolves.toBeNull();
  });

  it('does not resume an older unfinished paper when a newer paper exists', async () => {
    mockFindFirst.mockResolvedValue(paper({ id: 'paper-published', status: 'PUBLISHED', _count: { questions: 150 } }));
    await expect(findResumableFullPaper(INPUT)).resolves.toBeNull();
  });
});
