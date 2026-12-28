/**
 * POST /api/admin/subject-tests/generate
 *
 * FULL_PAPER (default)
 *   - Official TRE 4 paper: 150 questions, 150 marks, 150 minutes
 *   - Class 1–5: Language 30 + GS 120
 *   - Class 6–12: Language 30 + GS 40 + Subject 80
 *   - Each request stays within the Hobby 300s limit and can resume with testId
 *
 * CUSTOM_PRACTICE
 *   - 1–200 questions, 5–180 minutes — admin-specified
 */
export const runtime = 'nodejs';
export const maxDuration = 300;

import { NextResponse } from 'next/server';
import { generateTest, generateTestBatched } from '@/lib/admin/generation.service';
import { findResumableFullPaper, generateFullPaper, FULL_PAPER_WALL_CLOCK_MS } from '@/lib/admin/full-paper-generation.service';
import { tre4SubjectsByCategory } from '@/content/exams/tre4/subjects';
import { SUBJECT_SERIES_CATEGORIES } from '@/content/exams/tre4/subjects';
import {
  PAPER_LANGUAGES,
  PAPER_LEVELS,
  paperCategory,
  type PaperLanguage,
  type PaperLevel,
} from '@/content/exams/tre4/paper';
import type { GenerateTestInput, GeneratedDifficulty } from '@/types/generated-test';
import type { FullPaperInput } from '@/lib/admin/full-paper-generation.service';

export type SubjectTestFormat = 'FULL_PAPER' | 'CUSTOM_PRACTICE';
const VALID_FORMATS: SubjectTestFormat[] = ['FULL_PAPER', 'CUSTOM_PRACTICE'];
const VALID_DIFFS: GeneratedDifficulty[] = ['Beginner', 'Easy', 'Moderate', 'Hard', 'Very Hard', 'Mixed'];

type ValidationOk<T> = { valid: true; data: T };
type ValidationErr = { valid: false; error: string };
type Validated<T> = ValidationOk<T> | ValidationErr;

function parseDifficulty(b: Record<string, unknown>): Validated<GeneratedDifficulty> {
  const difficulty = typeof b.difficulty === 'string' ? b.difficulty.trim() : '';
  if (!(VALID_DIFFS as string[]).includes(difficulty)) {
    return { valid: false, error: `difficulty must be one of: ${VALID_DIFFS.join(', ')}` };
  }
  return { valid: true, data: difficulty as GeneratedDifficulty };
}

function validateFullPaperInput(b: Record<string, unknown>): Validated<FullPaperInput> {
  if (b.exam !== 'BPSC TRE 4') return { valid: false, error: 'Only BPSC TRE 4 is supported.' };

  const paperLevel = typeof b.paperLevel === 'string' ? b.paperLevel.trim() : '';
  if (!(PAPER_LEVELS as readonly string[]).includes(paperLevel)) {
    return { valid: false, error: `paperLevel must be one of: ${PAPER_LEVELS.join(', ')}` };
  }

  const language = typeof b.language === 'string' ? b.language.trim() : 'Hindi';
  if (!(PAPER_LANGUAGES as readonly string[]).includes(language)) {
    return { valid: false, error: `language must be one of: ${PAPER_LANGUAGES.join(', ')}` };
  }

  const diff = parseDifficulty(b);
  if (!diff.valid) return diff;

  const topic = typeof b.topic === 'string' ? b.topic.trim() : '';
  if (!topic) return { valid: false, error: 'topic is required.' };

  const level = paperLevel as PaperLevel;
  let category = typeof b.category === 'string' ? b.category.trim() : '';
  if (level === 'CLASS_1_5') {
    category = 'General Studies';
  } else if (!SUBJECT_SERIES_CATEGORIES.includes(category)) {
    return { valid: false, error: `category must be one of: ${SUBJECT_SERIES_CATEGORIES.join(', ')}` };
  }

  const subjectInfo = tre4SubjectsByCategory[category];
  const subjectLabel = subjectInfo?.label ?? category;

  const isPaid = b.isPaid !== false;
  const priceRupees = Number(b.priceRupees ?? 9);
  if (!Number.isFinite(priceRupees) || priceRupees < 1 || priceRupees > 999) {
    return { valid: false, error: 'priceRupees must be between 1 and 999.' };
  }
  const accessDays = Number(b.accessDays ?? 30);
  if (!Number.isInteger(accessDays) || accessDays < 1 || accessDays > 365) {
    return { valid: false, error: 'accessDays must be 1–365.' };
  }

  return {
    valid: true,
    data: {
      exam: 'BPSC TRE 4',
      paperLevel: level,
      language: language as PaperLanguage,
      category: paperCategory(level, category),
      subjectLabel,
      topic,
      difficulty: diff.data,
      isPaid,
      pricePaise: Math.round(priceRupees * 100),
      accessDays,
    },
  };
}

function validateCustomPracticeInput(b: Record<string, unknown>): Validated<GenerateTestInput> {
  if (b.exam !== 'BPSC TRE 4') return { valid: false, error: 'Only BPSC TRE 4 is supported.' };

  const category = typeof b.category === 'string' ? b.category.trim() : '';
  if (!SUBJECT_SERIES_CATEGORIES.includes(category) && category !== 'General Studies') {
    return { valid: false, error: `category must be one of: ${SUBJECT_SERIES_CATEGORIES.join(', ')}` };
  }

  const topic = typeof b.topic === 'string' ? b.topic.trim() : '';
  if (!topic) return { valid: false, error: 'topic is required.' };

  const diff = parseDifficulty(b);
  if (!diff.valid) return diff;

  const totalQuestions = Number(b.totalQuestions);
  if (!Number.isInteger(totalQuestions) || totalQuestions < 1 || totalQuestions > 200) {
    return { valid: false, error: 'totalQuestions must be 1–200 for CUSTOM_PRACTICE.' };
  }

  const durationMinutes = Number(b.durationMinutes);
  if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 180) {
    return { valid: false, error: 'durationMinutes must be 5–180 for CUSTOM_PRACTICE.' };
  }

  return {
    valid: true,
    data: {
      exam: 'BPSC TRE 4',
      category,
      topic,
      difficulty: diff.data,
      totalQuestions,
      durationMinutes,
      topicAdherenceMode: 'NORMAL',
    },
  };
}

function readSessionStartedAt(value: unknown, isContinue: boolean): number {
  const now = Date.now();
  if (!isContinue) return now;
  if (typeof value !== 'number' || !Number.isFinite(value)) return now;
  if (value > now + 5_000) return now;
  if (now - value > FULL_PAPER_WALL_CLOCK_MS + 60_000) return value;
  return value;
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'OpenAI API key is not configured.' }, { status: 503 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!rawBody || typeof rawBody !== 'object') {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const b = rawBody as Record<string, unknown>;
  const rawFormat = typeof b.testFormat === 'string' ? b.testFormat.trim() : 'FULL_PAPER';
  if (!(VALID_FORMATS as string[]).includes(rawFormat) && rawFormat !== 'FULL_SUBJECT_TEST') {
    return NextResponse.json({ error: 'testFormat must be FULL_PAPER or CUSTOM_PRACTICE.' }, { status: 400 });
  }

  if (rawFormat === 'FULL_PAPER' || rawFormat === 'FULL_SUBJECT_TEST') {
    const validation = validateFullPaperInput(b);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const { data: input } = validation;
    const requestedResumeId = typeof b.testId === 'string' ? b.testId.trim() : '';
    const resumeTestId = requestedResumeId || (await findResumableFullPaper(input)) || '';
    const sessionStartedAt = readSessionStartedAt(b.sessionStartedAt, Boolean(requestedResumeId));

    const encoder = new TextEncoder();
    const stream = new TransformStream<Uint8Array, Uint8Array>();
    const writer = stream.writable.getWriter();
    const send = (obj: Record<string, unknown>) =>
      writer.write(encoder.encode(JSON.stringify(obj) + '\n'));

    void (async () => {
      try {
        await send({
          stage: 'starting',
          totalBatches: input.paperLevel === 'CLASS_1_5' ? 10 : 11,
          resume: Boolean(resumeTestId),
          sessionStartedAt,
        });
        const result = await generateFullPaper(input, apiKey, {
          resumeTestId: resumeTestId || undefined,
          sessionStartedAt,
          onStarted: (testId, slug, totalBatches, completedQuestions) => {
            void send({
              stage: 'started',
              testId,
              slug,
              totalBatches,
              totalQuestions: completedQuestions,
              sessionStartedAt,
            });
          },
          onBatchComplete: (batchNum, totalBatches, totalQuestions) => {
            void send({ stage: 'batch_complete', batch: batchNum, totalBatches, totalQuestions });
          },
        });

        if (!result.ok) {
          await send({ stage: 'error', error: result.error, errorStage: result.stage });
        } else if (result.continue) {
          await send({
            stage: 'continue',
            testId: result.testId,
            slug: result.slug,
            completedQuestions: result.completedQuestions,
            nextBatch: result.nextBatch,
            totalBatches: result.totalBatches,
            sessionStartedAt,
          });
        } else {
          await send({
            stage: 'done',
            testId: result.testId,
            status: 'GENERATED',
            slug: result.slug,
            format: 'FULL_PAPER',
            totalQuestions: 150,
            durationMinutes: 150,
            generationMs: result.generationMs,
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unexpected error';
        await send({ stage: 'error', error: msg });
      } finally {
        await writer.close();
      }
    })();

    return new Response(stream.readable, {
      headers: {
        'Content-Type': 'application/x-ndjson',
        'Transfer-Encoding': 'chunked',
        'Cache-Control': 'no-cache',
        'X-Accel-Buffering': 'no',
      },
    });
  }

  const validation = validateCustomPracticeInput(b);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }
  const { data: input } = validation;

  if (input.totalQuestions <= 25) {
    const result = await generateTest(input, apiKey);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.stage === 'AI_CALL' ? 502 : 500 });
    }
    return NextResponse.json({
      testId: result.testId,
      status: 'GENERATED',
      slug: result.slug,
      format: 'CUSTOM_PRACTICE',
      totalQuestions: input.totalQuestions,
      generationMs: result.generationMs,
    });
  }

  const totalBatches = Math.ceil(input.totalQuestions / 25);
  const encoder = new TextEncoder();
  const stream = new TransformStream<Uint8Array, Uint8Array>();
  const writer = stream.writable.getWriter();
  const send = (obj: Record<string, unknown>) =>
    writer.write(encoder.encode(JSON.stringify(obj) + '\n'));

  void (async () => {
    try {
      await send({ stage: 'starting', totalBatches });
      const result = await generateTestBatched(input, apiKey, {
        onBatchComplete: (batchNum, totalQuestions) => {
          void send({ stage: 'batch_complete', batch: batchNum, totalBatches, totalQuestions });
        },
      });
      if (!result.ok) {
        await send({ stage: 'error', error: result.error, errorStage: result.stage });
      } else {
        await send({
          stage: 'done',
          testId: result.testId,
          status: 'GENERATED',
          slug: result.slug,
          format: 'CUSTOM_PRACTICE',
          totalQuestions: input.totalQuestions,
          generationMs: result.generationMs,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected error';
      await send({ stage: 'error', error: msg });
    } finally {
      await writer.close();
    }
  })();

  return new Response(stream.readable, {
    headers: {
      'Content-Type': 'application/x-ndjson',
      'Transfer-Encoding': 'chunked',
      'Cache-Control': 'no-cache',
      'X-Accel-Buffering': 'no',
    },
  });
}
