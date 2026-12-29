// Test Provider — maps PUBLISHED GeneratedTest rows to the ExamTest type
// used by the exam engine. Both static and DB tests produce identical ExamTest shapes.
//
// This module is server-only. Never import it in client components.
// Use GET /api/tests/[slug] for client-side test loading.

import { unstable_cache } from 'next/cache';
import { db } from '@/lib/db';
import { tre4TestsBySlug } from '@/content/exams/tre4/tests';
import { TRE4_MARKS } from '@/content/exams/tre4/config';
import { PUBLIC_CATALOG_TAG, CATALOG_TTL_SECONDS } from '@/lib/catalog-cache';
import type { ExamTest, ExamConfig, Question, CorrectOptionKey, OptionKey } from '@/types/exam';

// ─── Difficulty mapping ───────────────────────────────────────────────────────
function mapDifficulty(d: string): 'Beginner' | 'Intermediate' | 'Advanced' {
  if (d === 'Beginner' || d === 'Easy') return 'Beginner';
  if (d === 'Hard' || d === 'Very Hard') return 'Advanced';
  return 'Intermediate'; // Moderate, Mixed
}

// ─── Slug helper ─────────────────────────────────────────────────────────────
function toTopicId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// ─── DB row shape (from Prisma query) ────────────────────────────────────────
type DbTestRow = {
  id: string;
  exam: string;
  category: string;
  topic: string;
  slug: string;
  titleHi: string;
  titleEn: string;
  difficulty: string;
  totalQuestions: number;
  durationMinutes: number;
  publishedAt: Date | null;
  createdAt: Date;
  questions: Array<{
    id: string;
    order: number;
    category: string;
    questionHi: string;
    optionAHi: string;
    optionBHi: string;
    optionCHi: string;
    optionDHi: string;
    optionEHi: string;
    explanationHi: string;
    questionEn: string;
    optionAEn: string;
    optionBEn: string;
    optionCEn: string;
    optionDEn: string;
    optionEEn: string;
    explanationEn: string;
    correctOption: string;
  }>;
};

// ─── Mapper: DB row → ExamTest ───────────────────────────────────────────────
export function dbTestToExamTest(row: DbTestRow): ExamTest {
  const date = row.publishedAt?.toISOString().slice(0, 10) ?? row.createdAt.toISOString().slice(0, 10);

  const config: ExamConfig = {
    examId: 'bpsc-tre4',
    examName: 'BPSC TRE 4',
    totalQuestions: row.totalQuestions,
    durationMinutes: row.durationMinutes,
    marks: TRE4_MARKS,
  };

  const questions: Question[] = row.questions.map((q) => ({
    id: q.id,
    category: q.category,
    correctOption: q.correctOption as CorrectOptionKey,
    hi: {
      question: q.questionHi,
      options: {
        A: q.optionAHi,
        B: q.optionBHi,
        C: q.optionCHi,
        D: q.optionDHi,
        E: q.optionEHi,
      } as Record<OptionKey, string>,
      explanation: q.explanationHi,
    },
    en: {
      question: q.questionEn,
      options: {
        A: q.optionAEn,
        B: q.optionBEn,
        C: q.optionCEn,
        D: q.optionDEn,
        E: q.optionEEn,
      } as Record<OptionKey, string>,
      explanation: q.explanationEn,
    },
  }));

  return {
    id: row.id, // raw cuid — no prefix needed, no clash with "tre4-" static IDs
    slug: row.slug,
    date,
    title: row.titleEn,
    titleHi: row.titleHi,
    subject: row.category,
    subjectHi: row.category, // English fallback; bilingual category names are in the questions
    topicId: toTopicId(row.topic),
    difficulty: mapDifficulty(row.difficulty),
    config,
    questions,
  };
}

// ─── Look up a test by slug (static first, then PUBLISHED DB) ────────────────
export async function getTestBySlug(slug: string): Promise<ExamTest | null> {
  // Static tests are always available without DB call
  const staticTest = tre4TestsBySlug[slug];
  if (staticTest) return staticTest;

  // Look up in DB — only PUBLISHED tests are visible to students
  const row = await db.generatedTest.findFirst({
    where: { slug, status: 'PUBLISHED' },
    include: {
      questions: { orderBy: { order: 'asc' } },
    },
  });

  if (!row) return null;
  return dbTestToExamTest(row);
}

// ─── Look up a test by ID (static first, then PUBLISHED DB) ──────────────────
// Used by the scoring route to validate attempts server-side.
export async function getTestById(testId: string): Promise<ExamTest | null> {
  // Static tests use human-readable IDs like "tre4-2026-08-19-1857"
  const staticTest = Object.values(tre4TestsBySlug).find((t) => t.id === testId);
  if (staticTest) return staticTest;

  // DB tests use cuid IDs
  const row = await db.generatedTest.findFirst({
    where: { id: testId, status: 'PUBLISHED' },
    include: {
      questions: { orderBy: { order: 'asc' } },
    },
  });

  if (!row) return null;
  return dbTestToExamTest(row);
}

/**
 * Full paper, including the answer key, for a student who already submitted it.
 * Published papers and archived papers are included. Drafts are not.
 */
export async function getTestForOwnerReview(slug: string): Promise<ExamTest | null> {
  const staticTest = tre4TestsBySlug[slug];
  if (staticTest) return staticTest;

  const row = await db.generatedTest.findFirst({
    where: { slug, status: { in: ['PUBLISHED', 'ARCHIVED'] } },
    include: {
      questions: { orderBy: { order: 'asc' } },
    },
  });

  if (!row) return null;
  return dbTestToExamTest(row);
}

// ─── Get all PUBLISHED DB tests (for daily/category listing) ─────────────────
export type PublishedTestSummary = {
  id: string;
  slug: string;
  date: string;
  title: string;
  titleHi: string;
  subject: string;
  topicId: string;
  topic: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  difficultyLabel: string;
  paperLanguage: string | null;
  totalQuestions: number;
  durationMinutes: number;
  publishedAt: string;
  isPaid: boolean;
  pricePaise: number;
  paperFormat: string;
  paperLevel: string | null;
};

/**
 * Raw DB query for published tests — never call this directly from pages.
 * Use getPublishedDbTests() (the cached wrapper below) instead.
 */
async function _fetchPublishedDbTests(
  filters: { category?: string; exam?: string },
): Promise<PublishedTestSummary[]> {
  const rows = await db.generatedTest.findMany({
    where: {
      status: 'PUBLISHED',
      isPaid: false,
      ...(filters.exam ? { exam: filters.exam } : {}),
      ...(filters.category ? { category: filters.category } : {}),
    },
    orderBy: { publishedAt: 'desc' },
    select: {
      id: true,
      slug: true,
      titleHi: true,
      titleEn: true,
      category: true,
      topic: true,
      difficulty: true,
      paperLanguage: true,
      totalQuestions: true,
      durationMinutes: true,
      publishedAt: true,
      createdAt: true,
      isPaid: true,
      pricePaise: true,
      paperFormat: true,
      paperLevel: true,
    },
  });

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    date: r.publishedAt?.toISOString().slice(0, 10) ?? r.createdAt.toISOString().slice(0, 10),
    title: r.titleEn,
    titleHi: r.titleHi,
    subject: r.category,
    topicId: toTopicId(r.topic),
    topic: r.topic,
    difficulty: mapDifficulty(r.difficulty),
    difficultyLabel: r.difficulty,
    paperLanguage: r.paperLanguage,
    totalQuestions: r.totalQuestions,
    durationMinutes: r.durationMinutes,
    publishedAt: (r.publishedAt ?? r.createdAt).toISOString(),
    isPaid: r.isPaid,
    pricePaise: r.pricePaise,
    paperFormat: r.paperFormat,
    paperLevel: r.paperLevel,
  }));
}

/**
 * Cached wrapper for the published-tests listing query.
 *
 * Cache behaviour:
 *   - Tag: PUBLIC_CATALOG_TAG ('published-tests')
 *     → invalidated immediately when a test is published or archived
 *     → see catalog-cache.ts / publish.service.ts
 *   - TTL: CATALOG_TTL_SECONDS (60 s) — fallback if invalidation fails
 *
 * Cache keys are derived from the filter argument, so
 *   { exam: 'BPSC TRE 4' }  and
 *   { exam: 'BPSC TRE 4', category: 'History' }
 * are separate cache entries, both invalidated by the same tag.
 *
 * This wrapper is safe to call from server pages and Route Handlers.
 * It is NEVER used for admin, user-specific, or authentication data.
 */
const _cachedFetchPublishedDbTests = unstable_cache(
  _fetchPublishedDbTests,
  ['published-db-tests'],
  { tags: [PUBLIC_CATALOG_TAG], revalidate: CATALOG_TTL_SECONDS },
);

export async function getPublishedDbTests(
  filters: { category?: string; exam?: string } = {},
): Promise<PublishedTestSummary[]> {
  return _cachedFetchPublishedDbTests(filters);
}

async function _fetchPublishedPaidPapers(
  filters: { category?: string; exam?: string },
): Promise<PublishedTestSummary[]> {
  const rows = await db.generatedTest.findMany({
    where: {
      status: 'PUBLISHED',
      isPaid: true,
      ...(filters.exam ? { exam: filters.exam } : {}),
      ...(filters.category ? { category: filters.category } : {}),
    },
    orderBy: { publishedAt: 'desc' },
    select: {
      id: true,
      slug: true,
      titleHi: true,
      titleEn: true,
      category: true,
      topic: true,
      difficulty: true,
      paperLanguage: true,
      totalQuestions: true,
      durationMinutes: true,
      publishedAt: true,
      createdAt: true,
      isPaid: true,
      pricePaise: true,
      paperFormat: true,
      paperLevel: true,
    },
  });

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    date: r.publishedAt?.toISOString().slice(0, 10) ?? r.createdAt.toISOString().slice(0, 10),
    title: r.titleEn,
    titleHi: r.titleHi,
    subject: r.category,
    topicId: toTopicId(r.topic),
    topic: r.topic,
    difficulty: mapDifficulty(r.difficulty),
    difficultyLabel: r.difficulty,
    paperLanguage: r.paperLanguage,
    totalQuestions: r.totalQuestions,
    durationMinutes: r.durationMinutes,
    publishedAt: (r.publishedAt ?? r.createdAt).toISOString(),
    isPaid: r.isPaid,
    pricePaise: r.pricePaise,
    paperFormat: r.paperFormat,
    paperLevel: r.paperLevel,
  }));
}

const _cachedFetchPublishedPaidPapers = unstable_cache(
  _fetchPublishedPaidPapers,
  ['published-paid-papers'],
  { tags: [PUBLIC_CATALOG_TAG], revalidate: CATALOG_TTL_SECONDS },
);

export async function getPublishedPaidPapers(
  filters: { category?: string; exam?: string } = {},
): Promise<PublishedTestSummary[]> {
  return _cachedFetchPublishedPaidPapers(filters);
}

// ─── Minimal test metadata for the instructions page ─────────────────────────

/**
 * Lean shape for the instructions page — no questions, just the display fields
 * needed before the student clicks "Start Test".
 */
export type TestMeta = {
  id: string;
  title: string;
  titleHi: string;
  subject: string;
  difficulty: string;
  date: string;
  totalQuestions: number;
  durationMinutes: number;
  /** ID of the first question (for session initialisation). May be undefined for DB tests with no questions loaded. */
  firstQuestionId: string | undefined;
  isPaid: boolean;
  pricePaise: number;
  slug: string;
};

/**
 * Fetch only the metadata needed by the instructions page.
 * For static tests this is synchronous (no DB). For DB tests it runs a lean
 * SELECT (no questions JOIN), significantly cheaper than getTestBySlug().
 */
export async function getTestMetaBySlug(slug: string): Promise<TestMeta | null> {
  // Static tests — resolve instantly, no DB call
  const staticTest = tre4TestsBySlug[slug];
  if (staticTest) {
    return {
      id: staticTest.id,
      title: staticTest.title,
      titleHi: staticTest.titleHi,
      subject: staticTest.subject,
      difficulty: staticTest.difficulty,
      date: staticTest.date,
      totalQuestions: staticTest.config.totalQuestions,
      durationMinutes: staticTest.config.durationMinutes,
      firstQuestionId: staticTest.questions[0]?.id,
      isPaid: false,
      pricePaise: 0,
      slug: staticTest.slug,
    };
  }

  // DB test — lean query, no questions JOIN
  const row = await db.generatedTest.findFirst({
    where: { slug, status: 'PUBLISHED' },
    select: {
      id: true,
      titleHi: true,
      titleEn: true,
      category: true,
      difficulty: true,
      totalQuestions: true,
      durationMinutes: true,
      publishedAt: true,
      createdAt: true,
      isPaid: true,
      pricePaise: true,
      slug: true,
      // Fetch only the first question's ID for session init
      questions: {
        select: { id: true },
        orderBy: { order: 'asc' },
        take: 1,
      },
    },
  });

  if (!row) return null;

  const date = row.publishedAt?.toISOString().slice(0, 10) ?? row.createdAt.toISOString().slice(0, 10);
  return {
    id: row.id,
    title: row.titleEn,
    titleHi: row.titleHi,
    subject: row.category,
    difficulty: mapDifficulty(row.difficulty),
    date,
    totalQuestions: row.totalQuestions,
    durationMinutes: row.durationMinutes,
    firstQuestionId: row.questions[0]?.id,
    isPaid: row.isPaid,
    pricePaise: row.pricePaise,
    slug: row.slug,
  };
}
