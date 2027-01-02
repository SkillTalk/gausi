import { db } from '@/lib/db';
import {
  PAPER_LEVEL_LABELS,
  PAPER_LEVELS,
  type PaperLevel,
} from '@/content/exams/tre4/paper';
import { tre4SubjectsByCategory } from '@/content/exams/tre4/subjects';
import { getPublishedPaidPapers } from '@/lib/test-provider';
import { seriesPaperName, sortPaperSeries } from '@/lib/paid/paper-series';

export type MyPaperRow = {
  slug: string;
  titleEn: string;
  titleHi: string;
  kind: 'paper' | 'subjective';
  href: string;
  startHref: string;
  expiresAt: string;
  active: boolean;
};

function isPaperLevel(value: string | null | undefined): value is PaperLevel {
  return !!value && (PAPER_LEVELS as readonly string[]).includes(value);
}

export async function listStudentPapers(userId: string): Promise<MyPaperRow[]> {
  const now = Date.now();
  const [generated, subjective, catalog] = await Promise.all([
    db.generatedTestAccess.findMany({
      where: { userId },
      orderBy: { expiresAt: 'desc' },
      include: {
        generatedTest: {
          select: {
            slug: true,
            titleEn: true,
            titleHi: true,
            category: true,
            paperLevel: true,
            topic: true,
            publishedAt: true,
          },
        },
      },
    }),
    db.paidAccess.findMany({
      where: { userId },
      orderBy: { expiresAt: 'desc' },
      include: {
        paidTest: {
          select: { slug: true, titleEn: true, titleHi: true },
        },
      },
    }),
    getPublishedPaidPapers({ exam: 'BPSC TRE 4' }).catch(() => []),
  ]);

  const seriesNumbers = new Map<string, number>();
  const groups = new Map<string, typeof catalog>();
  for (const paper of catalog) {
    const key = `${paper.paperLevel ?? ''}::${paper.subject}`;
    const group = groups.get(key) ?? [];
    group.push(paper);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    for (const paper of sortPaperSeries(group)) {
      seriesNumbers.set(paper.slug, paper.seriesNumber);
    }
  }

  const papers: MyPaperRow[] = generated.map((row) => {
    const test = row.generatedTest;
    const level = isPaperLevel(test.paperLevel) ? PAPER_LEVEL_LABELS[test.paperLevel] : null;
    const subject = tre4SubjectsByCategory[test.category];
    const seriesNumber = seriesNumbers.get(test.slug);
    const named = seriesNumber
      ? seriesPaperName({
          seriesNumber,
          levelEn: level?.en,
          levelHi: level?.hi,
          subjectEn: subject?.label ?? test.category,
          subjectHi: subject?.labelHi ?? test.category,
        })
      : { en: test.titleEn, hi: test.titleHi || test.titleEn };

    return {
      slug: test.slug,
      titleEn: named.en,
      titleHi: named.hi,
      kind: 'paper',
      href: `/paid/paper/${test.slug}`,
      startHref: `/tre4/${test.slug}/instructions`,
      expiresAt: row.expiresAt.toISOString(),
      active: row.expiresAt.getTime() > now,
    };
  });

  const legacy: MyPaperRow[] = subjective.map((row) => ({
    slug: row.paidTest.slug,
    titleEn: row.paidTest.titleEn,
    titleHi: row.paidTest.titleHi || row.paidTest.titleEn,
    kind: 'subjective',
    href: `/paid/${row.paidTest.slug}`,
    startHref: `/paid/${row.paidTest.slug}`,
    expiresAt: row.expiresAt.toISOString(),
    active: row.expiresAt.getTime() > now,
  }));

  return [...papers, ...legacy].sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    return b.expiresAt.localeCompare(a.expiresAt);
  });
}
