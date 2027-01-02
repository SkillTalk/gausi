import { beforeEach, describe, expect, it, vi, type MockedFunction } from 'vitest';
import { db } from '@/lib/db';
import { getPublishedPaidPapers } from '@/lib/test-provider';

vi.mock('@/lib/db', () => ({
  db: {
    generatedTestAccess: { findMany: vi.fn() },
    paidAccess: { findMany: vi.fn() },
  },
}));

vi.mock('@/lib/test-provider', () => ({
  getPublishedPaidPapers: vi.fn(),
}));

import { listStudentPapers } from '@/lib/paid/my-papers';

const mockGenerated = db.generatedTestAccess.findMany as MockedFunction<typeof db.generatedTestAccess.findMany>;
const mockPaid = db.paidAccess.findMany as MockedFunction<typeof db.paidAccess.findMany>;
const mockCatalog = getPublishedPaidPapers as MockedFunction<typeof getPublishedPaidPapers>;

describe('listStudentPapers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCatalog.mockResolvedValue([
      {
        id: 'p1',
        slug: 'history-paper-1',
        date: '2026-12-30',
        title: 'History Paper 1',
        titleHi: 'इतिहास पेपर 1',
        subject: 'History',
        topicId: 'history',
        topic: 'Paper 1',
        difficulty: 'Beginner',
        difficultyLabel: 'Beginner',
        paperLanguage: 'Hindi',
        totalQuestions: 150,
        durationMinutes: 150,
        publishedAt: '2026-12-30T00:00:00.000Z',
        isPaid: true,
        pricePaise: 900,
        paperFormat: 'FULL_PAPER',
        paperLevel: 'CLASS_11_12',
      },
    ]);
  });

  it('returns purchased papers with series names and access state', async () => {
    mockGenerated.mockResolvedValue([
      {
        expiresAt: new Date(Date.now() + 86400000),
        generatedTest: {
          slug: 'history-paper-1',
          titleEn: 'History Paper 1',
          titleHi: 'इतिहास पेपर 1',
          category: 'History',
          paperLevel: 'CLASS_11_12',
          topic: 'Paper 1',
          publishedAt: new Date('2026-12-30T00:00:00.000Z'),
        },
      },
    ] as never);
    mockPaid.mockResolvedValue([] as never);

    const papers = await listStudentPapers('user-1');
    expect(papers).toHaveLength(1);
    expect(papers[0]?.titleEn).toContain('History Paper 1');
    expect(papers[0]?.active).toBe(true);
    expect(papers[0]?.startHref).toBe('/tre4/history-paper-1/instructions');
  });

  it('marks expired access so the student can buy again', async () => {
    mockGenerated.mockResolvedValue([
      {
        expiresAt: new Date(Date.now() - 86400000),
        generatedTest: {
          slug: 'history-paper-1',
          titleEn: 'History Paper 1',
          titleHi: 'इतिहास पेपर 1',
          category: 'History',
          paperLevel: 'CLASS_11_12',
          topic: 'Paper 1',
          publishedAt: new Date('2026-12-30T00:00:00.000Z'),
        },
      },
    ] as never);
    mockPaid.mockResolvedValue([] as never);

    const papers = await listStudentPapers('user-1');
    expect(papers[0]?.active).toBe(false);
    expect(papers[0]?.href).toBe('/paid/paper/history-paper-1');
  });
});
