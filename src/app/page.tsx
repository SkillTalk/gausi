import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import type { Route } from 'next';
import { tre4Tests } from '@/content/exams/tre4/tests';
import { tre4TopicGroups } from '@/content/exams/tre4/topics';
import { tre4SubjectSeries } from '@/content/exams/tre4/subjects';
import { PAPER_LEVELS, type PaperLevel } from '@/content/exams/tre4/paper';
import { getPublishedDbTests, getPublishedPaidPapers } from '@/lib/test-provider';
import {
  HomeClient,
  type HomeFreeTest,
  type HomePaidPaper,
} from '@/components/home/HomeClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { absolute: 'BPSC TRE 4 Mock Test — 150 प्रश्न, 150 मिनट | GAUSI' },
  description:
    'BPSC TRE 4 mock test for Bihar teacher exam. Choose Class 1–5, 6–8, 9–10 or 11–12 and practise full papers: 150 questions, 150 marks, 150 minutes.',
  alternates: { canonical: '/' },
};

function isPaperLevel(value: string | undefined): value is PaperLevel {
  return !!value && (PAPER_LEVELS as readonly string[]).includes(value);
}

export default async function HomePage() {
  let dbTests: Awaited<ReturnType<typeof getPublishedDbTests>> = [];
  let paidSummaries: Awaited<ReturnType<typeof getPublishedPaidPapers>> = [];
  try {
    dbTests = await getPublishedDbTests({ exam: 'BPSC TRE 4' });
    paidSummaries = await getPublishedPaidPapers({ exam: 'BPSC TRE 4' });
  } catch {
    dbTests = [];
    paidSummaries = [];
  }

  const staticCards: HomeFreeTest[] = tre4Tests.map((test) => ({
    id: test.id,
    slug: test.slug,
    title: test.title,
    titleHi: test.titleHi,
    subject: test.subject,
    date: test.date,
    totalQuestions: test.config.totalQuestions,
    durationMinutes: test.config.durationMinutes,
    difficulty: test.difficulty,
  }));

  const dbCards: HomeFreeTest[] = dbTests.map((test) => ({
    id: test.id,
    slug: test.slug,
    title: test.title,
    titleHi: test.titleHi,
    subject: test.subject,
    date: test.date,
    totalQuestions: test.totalQuestions,
    durationMinutes: test.durationMinutes,
    difficulty: test.difficulty,
  }));

  const bySlug = new Map<string, HomeFreeTest>();
  for (const test of staticCards) bySlug.set(test.slug, test);
  for (const test of dbCards) bySlug.set(test.slug, test);
  const allFree = [...bySlug.values()].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );

  const paidPapers: HomePaidPaper[] = paidSummaries.map((paper) => ({
    id: paper.id,
    slug: paper.slug,
    title: paper.title,
    titleHi: paper.titleHi,
    subject: paper.subject,
    paperLevel: paper.paperLevel,
    paperFormat: paper.paperFormat,
    totalQuestions: paper.totalQuestions,
    durationMinutes: paper.durationMinutes,
    pricePaise: paper.pricePaise,
    topic: paper.topic,
    difficultyLabel: paper.difficultyLabel,
    paperLanguage: paper.paperLanguage,
    publishedAt: paper.publishedAt,
  }));

  const topicCounts = new Map<string, number>();
  for (const group of tre4TopicGroups) {
    topicCounts.set(
      group.id,
      allFree.filter((test) => test.subject === group.dbCategory).length,
    );
  }

  const freeSubjectCounts = new Map<string, number>();
  for (const test of dbCards) {
    freeSubjectCounts.set(test.subject, (freeSubjectCounts.get(test.subject) ?? 0) + 1);
  }

  const savedClass = cookies().get('gausi_home_class')?.value;
  const latestTest = allFree[0] ?? null;

  return (
    <HomeClient
      initialLevel={isPaperLevel(savedClass) ? savedClass : null}
      latestTest={latestTest}
      recentTests={allFree.slice(1, 6)}
      paidPapers={paidPapers}
      resumeTests={[
        ...allFree.map((test) => ({
          id: test.id,
          slug: test.slug,
          title: test.title,
          titleHi: test.titleHi,
          href: `/tre4/${test.slug}/test` as Route,
        })),
        ...paidPapers.map((paper) => ({
          id: paper.id,
          slug: paper.slug,
          title: paper.title,
          titleHi: paper.titleHi,
          href: `/tre4/${paper.slug}/test` as Route,
        })),
      ]}
      topics={tre4TopicGroups.map((group) => ({
        id: group.id,
        label: group.label,
        labelHi: group.labelHi,
        testCount: topicCounts.get(group.id) ?? 0,
      }))}
      subjects={tre4SubjectSeries
        .filter((subject) => (freeSubjectCounts.get(subject.category) ?? 0) > 0)
        .map((subject) => ({
          slug: subject.slug,
          label: subject.label,
          labelHi: subject.labelHi,
          category: subject.category,
          testCount: freeSubjectCounts.get(subject.category) ?? 0,
        }))}
    />
  );
}
