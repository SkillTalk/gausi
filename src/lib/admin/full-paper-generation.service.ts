/**
 * Full TRE 4 paper generation — 150 questions, 150 marks, 150 minutes.
 *
 * Questions are generated in syllabus batches whose counts match the official
 * paper: Language 30, then General Studies 120 (Class 1–5) or
 * General Studies 40 + Subject 80 (Class 6–12).
 *
 * Each Vercel Hobby invocation stays under 300 seconds. Completed batches are
 * saved immediately so the next request can continue until the paper is done
 * or the 15-minute wall clock expires.
 *
 * New questions must stay unique within the same class and subject series.
 * Duplicate questions are rejected and regenerated before the batch is saved.
 *
 * If a paper stops mid-way, the next Generate click resumes that same paper
 * from the saved questions. A short lease stops a second request from calling
 * GPT for a paper that is already being generated.
 *
 * A finished GPT batch response is stored before schema and uniqueness checks.
 * If those checks fail or the request is interrupted, the next attempt reuses
 * that saved response. Questions are written onto the paper only after
 * uniqueness passes.
 *
 * Server-only. Never import in client components.
 */

import { db } from '@/lib/db';
import { validateAIOutput } from '@/lib/admin/question-validator';
import { buildSystemPrompt } from '@/lib/admin/generator-prompt';
import { generateTestSlug } from '@/lib/admin/slug-generator';
import { mapAIQuestionToDBRow } from '@/lib/admin/question-mapper';
import {
  FULL_PAPER_MINUTES,
  FULL_PAPER_QUESTIONS,
  PAPER_LANGUAGES,
  PAPER_LEVEL_LABELS,
  PAPER_LEVELS,
  buildFullPaperBatches,
  fullPaperQuestionCount,
  nextFullPaperBatchIndex,
  paperCategory,
  type PaperBatchSpec,
  type PaperLanguage,
  type PaperLevel,
} from '@/content/exams/tre4/paper';
import { tre4SubjectsByCategory } from '@/content/exams/tre4/subjects';
import type { AIGenerationResult, AIQuestion, GeneratedDifficulty } from '@/types/generated-test';
import type { GenerationError } from '@/lib/admin/generation.service';
import { loadSeriesQuestionBank } from '@/lib/admin/question-bank';
import { parseGenerationJson } from '@/lib/admin/batch-output';
import {
  bankPromptQuestions,
  findBatchDuplicateIndexes,
  findDuplicateQuestion,
  type BankQuestion,
} from '@/lib/admin/question-uniqueness';

const OPENAI_MODEL = 'gpt-4o';
const MINIMUM_REMAINING_BUDGET_MS = 45_000;
const PAUSE_REMAINING_BUDGET_MS = 90_000;
const MAX_DURATION_MS = 295_000;
const GENERATION_LEASE_MS = 6 * 60 * 1000;
export const FULL_PAPER_WALL_CLOCK_MS = 15 * 60 * 1000;

export type FullPaperInput = {
  exam: 'BPSC TRE 4';
  paperLevel: PaperLevel;
  language: PaperLanguage;
  category: string;
  subjectLabel: string;
  topic: string;
  difficulty: GeneratedDifficulty;
  isPaid: boolean;
  pricePaise: number;
  accessDays: number;
};

export type FullPaperSuccess = {
  ok: true;
  continue: false;
  testId: string;
  slug: string;
  generationMs: number;
};

export type FullPaperContinue = {
  ok: true;
  continue: true;
  testId: string;
  slug: string;
  completedQuestions: number;
  nextBatch: number;
  totalBatches: number;
};

export type FullPaperGenerationResult = FullPaperSuccess | FullPaperContinue | GenerationError;

type OAResp = { choices: Array<{ message: { content: string } }> };
type BatchCallResult =
  | { ok: true; data: OAResp }
  | { ok: false; error: string; aborted?: boolean };

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callOpenAIOnce(
  payload: object,
  apiKey: string,
  budgetRemainingMs: number,
  corrId: string,
  batchNum: number,
): Promise<BatchCallResult> {
  const MAX_RETRIES = 2;
  let lastError = 'Unknown error';
  let totalWaited = 0;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const attemptBudget = budgetRemainingMs - totalWaited;
    if (attemptBudget < 8_000) {
      return { ok: false, error: 'OpenAI call ran out of request budget', aborted: true };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(1_000, attemptBudget - 5_000));

    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (res.ok) {
        return { ok: true, data: (await res.json()) as OAResp };
      }

      const status = res.status;
      const errText = await res.text();
      lastError = `OpenAI HTTP ${status}: ${errText.slice(0, 200)}`;

      if (status === 400 || status === 401 || status === 402 || status === 403) {
        return { ok: false, error: lastError };
      }

      if (status === 429 || status >= 500) {
        if (attempt >= MAX_RETRIES) break;
        const retryAfterHeader = res.headers.get('Retry-After');
        let waitMs = 3000 * Math.pow(2, attempt);
        if (retryAfterHeader) {
          const asInt = parseInt(retryAfterHeader, 10);
          waitMs = !isNaN(asInt)
            ? asInt * 1000
            : Math.max(0, new Date(retryAfterHeader).getTime() - Date.now()) || waitMs;
        }
        if (totalWaited + waitMs + MINIMUM_REMAINING_BUDGET_MS > budgetRemainingMs) break;
        console.warn(`[${corrId}] batch ${batchNum} retry ${attempt + 1} after ${waitMs}ms (HTTP ${status})`);
        await sleep(waitMs);
        totalWaited += waitMs;
        continue;
      }

      return { ok: false, error: lastError };
    } catch (err) {
      const aborted = err instanceof Error && err.name === 'AbortError';
      lastError = aborted
        ? 'OpenAI call ran out of request budget'
        : err instanceof Error
          ? err.message
          : 'Network error';
      if (aborted) {
        return { ok: false, error: lastError, aborted: true };
      }
      if (attempt >= MAX_RETRIES) break;
      const waitMs = 2000 * Math.pow(2, attempt);
      if (totalWaited + waitMs + MINIMUM_REMAINING_BUDGET_MS > budgetRemainingMs) break;
      await sleep(waitMs);
      totalWaited += waitMs;
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, error: lastError };
}

function detectLiteralDuplicates(questions: AIQuestion[]): string | null {
  const seen = new Map<string, number>();
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const key = `${q.questionEn.toLowerCase().replace(/\s+/g, ' ').trim()}|||${q.questionHi.toLowerCase().replace(/\s+/g, ' ').trim()}`;
    const firstIdx = seen.get(key);
    if (firstIdx !== undefined) {
      return `Literal duplicate detected: Q${firstIdx + 1} and Q${i + 1} are identical.`;
    }
    seen.set(key, i);
  }
  return null;
}

async function markFailed(testId: string, errorMessage: string): Promise<void> {
  await db.generatedTest
    .update({
      where: { id: testId },
      data: { status: 'DRAFT', errorMessage, generationLeaseUntil: null },
    })
    .catch(() => {});
}

async function claimGenerationLease(testId: string): Promise<boolean> {
  const now = new Date();
  const claimed = await db.generatedTest.updateMany({
    where: {
      id: testId,
      OR: [{ generationLeaseUntil: null }, { generationLeaseUntil: { lt: now } }],
    },
    data: {
      status: 'GENERATING',
      errorMessage: null,
      generationLeaseUntil: new Date(now.getTime() + GENERATION_LEASE_MS),
    },
  });
  return claimed.count === 1;
}

async function refreshGenerationLease(testId: string): Promise<void> {
  await db.generatedTest
    .update({
      where: { id: testId },
      data: { generationLeaseUntil: new Date(Date.now() + GENERATION_LEASE_MS) },
    })
    .catch(() => {});
}

async function clearGenerationLease(testId: string): Promise<void> {
  await db.generatedTest
    .update({
      where: { id: testId },
      data: { generationLeaseUntil: null },
    })
    .catch(() => {});
}

async function loadSavedQuestions(testId: string): Promise<AIQuestion[]> {
  const rows = await db.generatedQuestion.findMany({
    where: { testId },
    orderBy: { order: 'asc' },
  });
  return rows.map(dbQuestionToAI);
}

async function saveRawBatchOutput(testId: string, batchIndex: number, rawJson: string): Promise<void> {
  await db.generatedBatchOutput.upsert({
    where: { testId_batchIndex: { testId, batchIndex } },
    create: { testId, batchIndex, rawJson, acceptedJson: null },
    update: { rawJson, acceptedJson: null },
  });
}

async function saveAcceptedBatchOutput(
  testId: string,
  batchIndex: number,
  questions: AIQuestion[],
): Promise<void> {
  await db.generatedBatchOutput.updateMany({
    where: { testId, batchIndex },
    data: { acceptedJson: JSON.stringify(questions) },
  });
}

async function loadBatchOutput(testId: string, batchIndex: number) {
  return db.generatedBatchOutput.findUnique({
    where: { testId_batchIndex: { testId, batchIndex } },
  });
}

async function clearBatchOutput(testId: string, batchIndex: number): Promise<void> {
  await db.generatedBatchOutput
    .deleteMany({ where: { testId, batchIndex } })
    .catch(() => {});
}

function parseAcceptedQuestions(raw: string | null | undefined, expectedCount: number): AIQuestion[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AIQuestion[];
    if (!Array.isArray(parsed) || parsed.length !== expectedCount) return null;
    return parsed;
  } catch {
    return null;
  }
}

const SERIES_NUMBERING_STATUSES = ['GENERATED', 'VALIDATING', 'VALIDATION_FAILED', 'READY', 'SCHEDULED', 'PUBLISHED'] as const;

function seriesNumberFromTopic(topic: string): number {
  const match = topic.match(/Paper\s+(\d+)/i);
  const value = match ? Number(match[1]) : NaN;
  return Number.isInteger(value) && value > 0 ? value : 1;
}

async function nextSeriesPaperNumber(paperLevel: PaperLevel, category: string): Promise<number> {
  const existing = await db.generatedTest.count({
    where: {
      paperFormat: 'FULL_PAPER',
      paperLevel,
      category,
      status: { in: [...SERIES_NUMBERING_STATUSES] },
    },
  });
  return existing + 1;
}

function seriesTopic(input: FullPaperInput, seriesNumber: number): string {
  const level = PAPER_LEVEL_LABELS[input.paperLevel].en;
  const subject = input.paperLevel === 'CLASS_1_5' ? '' : ` ${input.subjectLabel}`;
  return `${level}${subject} — ${input.language} — Paper ${seriesNumber}`;
}

function paperTitles(input: FullPaperInput): { titleHi: string; titleEn: string } {
  const level = PAPER_LEVEL_LABELS[input.paperLevel];
  const seriesNumber = seriesNumberFromTopic(input.topic);
  const subjectHi = tre4SubjectsByCategory[input.category]?.labelHi ?? input.subjectLabel;
  if (input.paperLevel === 'CLASS_1_5') {
    return {
      titleHi: `${level.hi} पूर्ण पेपर ${seriesNumber} — भाषा + सामान्य अध्ययन`,
      titleEn: `${level.en} Full Paper ${seriesNumber} — Language + General Studies`,
    };
  }
  return {
    titleHi: `${level.hi} ${subjectHi} पेपर ${seriesNumber}`,
    titleEn: `${level.en} ${input.subjectLabel} Paper ${seriesNumber}`,
  };
}

function dbQuestionToAI(q: {
  order: number;
  category: string;
  topic: string;
  difficulty: string;
  questionType: string;
  questionHi: string;
  optionAHi: string;
  optionBHi: string;
  optionCHi: string;
  optionDHi: string;
  explanationHi: string;
  questionEn: string;
  optionAEn: string;
  optionBEn: string;
  optionCEn: string;
  optionDEn: string;
  explanationEn: string;
  correctOption: string;
}): AIQuestion {
  return {
    order: q.order,
    category: q.category,
    topic: q.topic,
    difficulty: q.difficulty,
    questionType: q.questionType as AIQuestion['questionType'],
    questionHi: q.questionHi,
    optionAHi: q.optionAHi,
    optionBHi: q.optionBHi,
    optionCHi: q.optionCHi,
    optionDHi: q.optionDHi,
    explanationHi: q.explanationHi,
    questionEn: q.questionEn,
    optionAEn: q.optionAEn,
    optionBEn: q.optionBEn,
    optionCEn: q.optionCEn,
    optionDEn: q.optionDEn,
    explanationEn: q.explanationEn,
    correctOption: q.correctOption,
  };
}

function isPaperLevel(value: string | null): value is PaperLevel {
  return !!value && (PAPER_LEVELS as readonly string[]).includes(value);
}

function isPaperLanguage(value: string | null): value is PaperLanguage {
  return !!value && (PAPER_LANGUAGES as readonly string[]).includes(value);
}

function toBankQuestion(question: AIQuestion): BankQuestion {
  return {
    category: question.category,
    questionEn: question.questionEn,
    questionHi: question.questionHi,
    optionAEn: question.optionAEn,
    optionBEn: question.optionBEn,
    optionCEn: question.optionCEn,
    optionDEn: question.optionDEn,
    correctOption: question.correctOption,
  };
}

function buildBatchUserPrompt(
  batch: PaperBatchSpec,
  batchNumber: number,
  totalBatches: number,
  input: FullPaperInput,
  prevQuestions: AIQuestion[],
  seriesBank: BankQuestion[],
  questionCount = batch.count,
): string {
  const difficultyNotes: Record<string, string> = {
    Beginner: 'Use simple, basic concepts. Avoid tricky wording.',
    Easy: 'Use straightforward concepts. Questions require basic recall.',
    Moderate: 'Mix basic recall with applied understanding.',
    Hard: 'Include nuanced details, subtle distinctions, and multi-step reasoning.',
    'Very Hard': 'Use statement evaluation, assertion-reason, and close-alternative distractors. Keep exactly one correct answer.',
    Mixed: 'Include a balanced mix of difficulty levels appropriate for BPSC TRE 4.',
  };

  const prevBlock =
    prevQuestions.length > 0
      ? [
          '',
          'DO NOT REPEAT THESE QUESTIONS FROM THIS PAPER:',
          ...prevQuestions.map((q, i) => `${i + 1}. ${q.questionEn}`),
          '',
        ].join('\n')
      : '';

  const seriesQuestions = bankPromptQuestions(seriesBank, batch.part);
  const seriesBlock =
    seriesQuestions.length > 0
      ? [
          '',
          'DO NOT REPEAT THESE QUESTIONS FROM EARLIER PAPERS IN THIS SAME CLASS AND SUBJECT SERIES:',
          ...seriesQuestions.map((question, i) => `${i + 1}. ${question}`),
          'Do not ask the same fact again with different wording.',
          '',
        ].join('\n')
      : '';

  return [
    `Generate exactly ${questionCount} unique bilingual MCQ questions for a BPSC TRE 4 full paper.`,
    questionCount === batch.count
      ? `This is batch ${batchNumber} of ${totalBatches}. Use orders 1 through ${questionCount}.`
      : `This is a replacement request for batch ${batchNumber} of ${totalBatches}. Ignore any earlier instruction to generate ${batch.count} questions. Return exactly ${questionCount} new questions.`,
    'The server will remap these to the correct global order.',
    'Each question must test a different fact. Put the tested word, sentence, number, or place inside the question text.',
    '',
    `Exam: ${input.exam}`,
    `Class level: ${PAPER_LEVEL_LABELS[input.paperLevel].en}`,
    `Paper part: ${batch.part}`,
    `Focus: ${batch.topicFocus}`,
    `Difficulty: ${input.difficulty}`,
    `Difficulty guidance: ${difficultyNotes[input.difficulty] ?? difficultyNotes.Mixed}`,
    '',
    'SYLLABUS SCOPE (every question must comply):',
    batch.scope,
    prevBlock,
    seriesBlock,
    'Return ONLY this JSON:',
    `{
  "titleHi": "<unused>",
  "titleEn": "<unused>",
  "questions": [
    {
      "order": 1,
      "category": "${batch.category}",
      "topic": "${batch.topicFocus}",
      "difficulty": "<Beginner | Easy | Moderate | Hard | Very Hard>",
      "questionType": "<DIRECT | STATEMENT | QUOTE_ATTRIBUTION | CHRONOLOGY | MATCHING | ASSERTION_REASON>",
      "questionHi": "<Hindi question text>",
      "optionAHi": "<Hindi option A>",
      "optionBHi": "<Hindi option B>",
      "optionCHi": "<Hindi option C>",
      "optionDHi": "<Hindi option D>",
      "explanationHi": "<Hindi explanation — 1-2 sentences>",
      "questionEn": "<English question text>",
      "optionAEn": "<English option A>",
      "optionBEn": "<English option B>",
      "optionCEn": "<English option C>",
      "optionDEn": "<English option D>",
      "explanationEn": "<English explanation — 1-2 sentences>",
      "correctOption": "A"
    }
  ]
}`,
    `Generate all ${questionCount} questions now. correctOption must be one of: A, B, C, D — never E.`,
  ].join('\n');
}

async function uniquifyBatch(opts: {
  questions: AIQuestion[];
  batch: PaperBatchSpec;
  batchNumber: number;
  totalBatches: number;
  input: FullPaperInput;
  prevQuestions: AIQuestion[];
  seriesBank: BankQuestion[];
  apiKey: string;
  corrId: string;
  budgetRemainingMs: () => number;
}): Promise<
  | { ok: true; questions: AIQuestion[] }
  | { ok: false; error: string; aborted?: boolean }
> {
  const resolved = [...opts.questions];
  const paperBank = () => [...opts.seriesBank, ...opts.prevQuestions.map(toBankQuestion)];

  for (let attempt = 0; attempt < 5; attempt++) {
    const duplicateIndexes = findBatchDuplicateIndexes(resolved.map(toBankQuestion), paperBank());
    if (duplicateIndexes.length === 0) {
      return { ok: true, questions: resolved };
    }

    const budgetRemainingMs = opts.budgetRemainingMs();
    if (budgetRemainingMs < MINIMUM_REMAINING_BUDGET_MS) {
      return { ok: false, error: 'OpenAI call ran out of request budget', aborted: true };
    }

    const keptQuestions = resolved.filter((_, index) => !duplicateIndexes.includes(index));
    const rejected = duplicateIndexes.map((index) => {
      const question = resolved[index];
      const match = findDuplicateQuestion(toBankQuestion(question), [
        ...paperBank(),
        ...keptQuestions.map(toBankQuestion),
      ]);
      return { question, match };
    });
    const askCount = duplicateIndexes.length + 2;
    const collisionBlock = [
      '',
      'REPLACEMENT TASK: the questions below were rejected because they repeat an earlier question.',
      'Write different facts. Do not rephrase a rejected question or the question it collided with.',
      ...rejected.map((item, i) => {
        const collided = item.match?.existing.questionEn ?? 'another question in this batch';
        return `${i + 1}. REJECTED: ${item.question.questionEn}\n   ALREADY USED: ${collided}`;
      }),
      '',
    ].join('\n');

    const payload = {
      model: OPENAI_MODEL,
      messages: [
        { role: 'system', content: buildSystemPrompt('STRICT') },
        {
          role: 'user',
          content:
            buildBatchUserPrompt(
              opts.batch,
              opts.batchNumber,
              opts.totalBatches,
              opts.input,
              [...opts.prevQuestions, ...keptQuestions],
              opts.seriesBank,
              askCount,
            ) + collisionBlock,
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.8,
      max_tokens: 16000,
    };

    const callResult = await callOpenAIOnce(
      payload,
      opts.apiKey,
      budgetRemainingMs,
      opts.corrId,
      opts.batchNumber,
    );
    if (!callResult.ok) {
      if (callResult.aborted) {
        return { ok: false, error: callResult.error, aborted: true };
      }
      continue;
    }

    let aiResult: AIGenerationResult;
    try {
      aiResult = JSON.parse(callResult.data.choices?.[0]?.message?.content ?? '') as AIGenerationResult;
    } catch {
      continue;
    }

    const structVal = validateAIOutput(aiResult, askCount);
    if (!structVal.valid) {
      continue;
    }

    const acceptedBank = [...paperBank(), ...keptQuestions.map(toBankQuestion)];
    const replacements: AIQuestion[] = [];
    for (const replacement of aiResult.questions as AIQuestion[]) {
      const candidate = {
        ...replacement,
        category: opts.batch.category,
        topic: opts.batch.topicFocus,
      };
      if (findDuplicateQuestion(toBankQuestion(candidate), acceptedBank)) continue;
      replacements.push(candidate);
      acceptedBank.push(toBankQuestion(candidate));
      if (replacements.length === duplicateIndexes.length) break;
    }

    duplicateIndexes.forEach((questionIndex, replacementIndex) => {
      const replacement = replacements[replacementIndex];
      if (!replacement) return;
      resolved[questionIndex] = {
        ...replacement,
        order: resolved[questionIndex].order,
        category: opts.batch.category,
        topic: opts.batch.topicFocus,
      };
    });
  }

  const remaining = findBatchDuplicateIndexes(resolved.map(toBankQuestion), paperBank());
  if (remaining.length > 0) {
    return {
      ok: false,
      error:
        `Batch ${opts.batchNumber} (${opts.batch.topicFocus}) still repeated questions after replacements. ${opts.prevQuestions.length} questions are saved. Generate again to continue this paper.`,
    };
  }

  return { ok: true, questions: resolved };
}

function batchForOrder(
  batches: PaperBatchSpec[],
  order: number,
): { batch: PaperBatchSpec; batchNumber: number } | null {
  let cursor = 0;
  for (let i = 0; i < batches.length; i++) {
    cursor += batches[i].count;
    if (order <= cursor) return { batch: batches[i], batchNumber: i + 1 };
  }
  return null;
}

async function replaceSavedQuestion(
  testId: string,
  question: AIQuestion,
): Promise<void> {
  const row = mapAIQuestionToDBRow(question, testId, question.order);
  await db.generatedQuestion.update({
    where: { testId_order: { testId, order: question.order } },
    data: {
      category: row.category,
      topic: row.topic,
      difficulty: row.difficulty,
      questionType: row.questionType,
      questionHi: row.questionHi,
      optionAHi: row.optionAHi,
      optionBHi: row.optionBHi,
      optionCHi: row.optionCHi,
      optionDHi: row.optionDHi,
      optionEHi: row.optionEHi,
      explanationHi: row.explanationHi,
      questionEn: row.questionEn,
      optionAEn: row.optionAEn,
      optionBEn: row.optionBEn,
      optionCEn: row.optionCEn,
      optionDEn: row.optionDEn,
      optionEEn: row.optionEEn,
      explanationEn: row.explanationEn,
      correctOption: row.correctOption,
      questionVersion: { increment: 1 },
    },
  });
}

async function repairSavedDuplicates(opts: {
  testId: string;
  batches: PaperBatchSpec[];
  input: FullPaperInput;
  seriesBank: BankQuestion[];
  apiKey: string;
  corrId: string;
  budgetRemainingMs: () => number;
}): Promise<
  | { ok: true; questions: AIQuestion[] }
  | { ok: false; error: string; aborted?: boolean }
> {
  for (let attempt = 0; attempt < 40; attempt++) {
    const questions = await loadSavedQuestions(opts.testId);
    const duplicateIndexes = findBatchDuplicateIndexes(
      questions.map(toBankQuestion),
      opts.seriesBank,
    );
    if (duplicateIndexes.length === 0) {
      return { ok: true, questions };
    }

    const budgetRemainingMs = opts.budgetRemainingMs();
    if (budgetRemainingMs < MINIMUM_REMAINING_BUDGET_MS) {
      return { ok: false, error: 'OpenAI call ran out of request budget', aborted: true };
    }

    const firstIndex = duplicateIndexes[0];
    const located = batchForOrder(opts.batches, questions[firstIndex].order);
    if (!located) {
      return { ok: false, error: `Could not find the batch for question ${questions[firstIndex].order}.` };
    }

    const batchDuplicateIndexes = duplicateIndexes
      .filter((index) => batchForOrder(opts.batches, questions[index].order)?.batchNumber === located.batchNumber)
      .slice(0, 8);
    const keptQuestions = questions.filter((_, index) => !batchDuplicateIndexes.includes(index));
    const rejected = batchDuplicateIndexes.map((index) => {
      const question = questions[index];
      const match = findDuplicateQuestion(toBankQuestion(question), [
        ...opts.seriesBank,
        ...keptQuestions.map(toBankQuestion),
      ]);
      return { question, match };
    });
    const askCount = batchDuplicateIndexes.length + 2;
    const collisionBlock = [
      '',
      'REPLACEMENT TASK: the questions below were rejected because they repeat an earlier question.',
      'Write different facts. Do not rephrase a rejected question or the question it collided with.',
      ...rejected.map((item, i) => {
        const collided = item.match?.existing.questionEn ?? 'another question on this paper';
        return `${i + 1}. REJECTED: ${item.question.questionEn}\n   ALREADY USED: ${collided}`;
      }),
      '',
    ].join('\n');

    const payload = {
      model: OPENAI_MODEL,
      messages: [
        { role: 'system', content: buildSystemPrompt('STRICT') },
        {
          role: 'user',
          content:
            buildBatchUserPrompt(
              located.batch,
              located.batchNumber,
              opts.batches.length,
              opts.input,
              keptQuestions,
              opts.seriesBank,
              askCount,
            ) + collisionBlock,
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.8,
      max_tokens: 16000,
    };

    const callResult = await callOpenAIOnce(
      payload,
      opts.apiKey,
      budgetRemainingMs,
      opts.corrId,
      located.batchNumber,
    );
    if (!callResult.ok) {
      if (callResult.aborted) {
        return { ok: false, error: callResult.error, aborted: true };
      }
      continue;
    }

    let aiResult: AIGenerationResult;
    try {
      aiResult = JSON.parse(callResult.data.choices?.[0]?.message?.content ?? '') as AIGenerationResult;
    } catch {
      continue;
    }

    const structVal = validateAIOutput(aiResult, askCount);
    if (!structVal.valid) continue;

    const acceptedBank = [...opts.seriesBank, ...keptQuestions.map(toBankQuestion)];
    const replacements: AIQuestion[] = [];
    for (const candidate of aiResult.questions as AIQuestion[]) {
      const next = {
        ...candidate,
        category: located.batch.category,
        topic: located.batch.topicFocus,
      };
      if (findDuplicateQuestion(toBankQuestion(next), acceptedBank)) continue;
      replacements.push(next);
      acceptedBank.push(toBankQuestion(next));
      if (replacements.length === batchDuplicateIndexes.length) break;
    }
    if (replacements.length === 0) continue;

    for (let i = 0; i < replacements.length; i++) {
      const target = questions[batchDuplicateIndexes[i]];
      await replaceSavedQuestion(opts.testId, {
        ...replacements[i],
        order: target.order,
        category: located.batch.category,
        topic: located.batch.topicFocus,
      });
    }
  }

  const remainingQuestions = await loadSavedQuestions(opts.testId);
  const remaining = findBatchDuplicateIndexes(
    remainingQuestions.map(toBankQuestion),
    opts.seriesBank,
  );
  if (remaining.length > 0) {
    if (opts.budgetRemainingMs() < MINIMUM_REMAINING_BUDGET_MS) {
      return { ok: false, error: 'OpenAI call ran out of request budget', aborted: true };
    }
    return {
      ok: false,
      error: `Question ${remainingQuestions[remaining[0]].order} still repeated another question after replacements. Generate again to continue this paper.`,
    };
  }

  return { ok: true, questions: remainingQuestions };
}

async function saveBatch(
  testId: string,
  questions: AIQuestion[],
  startOrder: number,
): Promise<void> {
  const rows = questions.map((q, idx) => mapAIQuestionToDBRow(q, testId, startOrder + idx));
  try {
    await db.generatedQuestion.createMany({ data: rows });
  } catch (err) {
    const existing = await db.generatedQuestion.count({ where: { testId } });
    if (existing >= startOrder - 1 + questions.length) return;
    throw err;
  }
  await db.generatedTest.update({
    where: { id: testId },
    data: { errorMessage: null },
  });
}

export async function findResumableFullPaper(input: FullPaperInput): Promise<string | null> {
  const category = paperCategory(input.paperLevel, input.category);
  const latest = await db.generatedTest.findFirst({
    where: {
      exam: input.exam,
      paperFormat: 'FULL_PAPER',
      paperLevel: input.paperLevel,
      category,
      paperLanguage: input.language,
      difficulty: input.difficulty,
    },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { questions: true } } },
  });
  if (!latest) return null;
  if (latest.status !== 'DRAFT' && latest.status !== 'GENERATING') return null;

  const saved = latest._count.questions;
  if (saved >= FULL_PAPER_QUESTIONS) return latest.id;
  if (saved === 0) return latest.id;

  const batches = buildFullPaperBatches(input.paperLevel, input.language, input.subjectLabel);
  return nextFullPaperBatchIndex(batches, saved) === null ? null : latest.id;
}

export async function generateFullPaper(
  input: FullPaperInput,
  apiKey: string,
  opts?: {
    resumeTestId?: string;
    sessionStartedAt?: number;
    onStarted?: (testId: string, slug: string, totalBatches: number, completedQuestions: number) => void;
    onBatchComplete?: (batchNum: number, totalBatches: number, totalQuestions: number) => void;
  },
): Promise<FullPaperGenerationResult> {
  const reqStart = Date.now();
  const sessionStartedAt = opts?.sessionStartedAt ?? reqStart;
  const corrId = `paper-${Date.now().toString(36)}`;

  let testId: string;
  let slug: string;
  let createdAt: Date;
  let workingInput = input;
  let allQuestions: AIQuestion[] = [];

  if (opts?.resumeTestId) {
    const existing = await db.generatedTest.findUnique({
      where: { id: opts.resumeTestId },
      include: { questions: { orderBy: { order: 'asc' } } },
    });
    if (!existing || existing.paperFormat !== 'FULL_PAPER') {
      return { ok: false, error: 'Full paper generation record was not found.', stage: 'SETUP' };
    }
    if (existing.status === 'GENERATED' && existing.questions.length === FULL_PAPER_QUESTIONS) {
      return {
        ok: true,
        continue: false,
        testId: existing.id,
        slug: existing.slug,
        generationMs: existing.generationMs ?? Date.now() - existing.createdAt.getTime(),
      };
    }
    if (existing.status !== 'GENERATING' && existing.status !== 'DRAFT') {
      return { ok: false, error: 'This paper can no longer be resumed.', stage: 'SETUP' };
    }
    if (!isPaperLevel(existing.paperLevel) || !isPaperLanguage(existing.paperLanguage)) {
      return { ok: false, error: 'This paper is missing class level or language and cannot resume.', stage: 'SETUP' };
    }

    workingInput = {
      ...input,
      paperLevel: existing.paperLevel,
      language: existing.paperLanguage,
      category: existing.category,
      subjectLabel: tre4SubjectsByCategory[existing.category]?.label ?? existing.category,
      topic: existing.topic,
      difficulty: existing.difficulty as GeneratedDifficulty,
      isPaid: existing.isPaid,
      pricePaise: existing.pricePaise,
      accessDays: existing.accessDays,
    };
    testId = existing.id;
    slug = existing.slug;
    createdAt = existing.createdAt;
    allQuestions = existing.questions.map(dbQuestionToAI);

  } else {
    const category = paperCategory(input.paperLevel, input.category);
    const seriesNumber = await nextSeriesPaperNumber(input.paperLevel, category);
    input = { ...input, category, topic: seriesTopic(input, seriesNumber) };
    workingInput = input;
    const titles = paperTitles(input);
    slug = generateTestSlug(category, input.topic);
    const batchesForScope = buildFullPaperBatches(input.paperLevel, input.language, input.subjectLabel);
    const strictScope = batchesForScope.map((b) => `${b.category} (${b.count}): ${b.topicFocus}`).join('\n');

    try {
      const created = await db.generatedTest.create({
        data: {
          exam: input.exam,
          category,
          topic: input.topic,
          slug,
          titleHi: titles.titleHi,
          titleEn: titles.titleEn,
          difficulty: input.difficulty,
          totalQuestions: FULL_PAPER_QUESTIONS,
          durationMinutes: FULL_PAPER_MINUTES,
          status: 'GENERATING',
          generationSource: 'openai',
          generationModel: OPENAI_MODEL,
          strictTopicScope: strictScope,
          topicAdherenceMode: 'STRICT',
          excludeScope: null,
          plannedPublishAt: null,
          paperFormat: 'FULL_PAPER',
          paperLevel: input.paperLevel,
          paperLanguage: input.language,
          isPaid: input.isPaid,
          pricePaise: input.pricePaise,
          accessDays: input.accessDays,
        },
      });
      testId = created.id;
      createdAt = created.createdAt;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'DB create failed';
      return { ok: false, error: `Failed to create test record: ${msg}`, stage: 'SETUP' };
    }
  }

  const batches = buildFullPaperBatches(workingInput.paperLevel, workingInput.language, workingInput.subjectLabel);
  const plannedCount = fullPaperQuestionCount(batches);
  if (plannedCount !== FULL_PAPER_QUESTIONS) {
    await markFailed(testId, `Paper blueprint has ${plannedCount} questions, expected ${FULL_PAPER_QUESTIONS}.`);
    return { ok: false, error: `Paper blueprint has ${plannedCount} questions, expected ${FULL_PAPER_QUESTIONS}.`, stage: 'SETUP' };
  }

  const claimed = await claimGenerationLease(testId);
  if (!claimed) {
    const savedNow = await db.generatedQuestion.count({ where: { testId } });
    opts?.onStarted?.(testId, slug, batches.length, savedNow);
    return {
      ok: true,
      continue: true,
      testId,
      slug,
      completedQuestions: savedNow,
      nextBatch: (nextFullPaperBatchIndex(batches, savedNow) ?? batches.length) + 1,
      totalBatches: batches.length,
    };
  }

  allQuestions = await loadSavedQuestions(testId);
  const startBatchIdx = nextFullPaperBatchIndex(batches, allQuestions.length);
  if (startBatchIdx === null) {
    const msg = `Saved question count ${allQuestions.length} is not on a batch boundary.`;
    await markFailed(testId, msg);
    return { ok: false, error: msg, stage: 'SETUP' };
  }

  opts?.onStarted?.(testId, slug, batches.length, allQuestions.length);

  const seriesBank = await loadSeriesQuestionBank({
    exam: workingInput.exam,
    paperLevel: workingInput.paperLevel,
    category: workingInput.category,
    excludeTestId: testId,
  });

  const pauseAndContinue = async (): Promise<FullPaperContinue> => {
    await clearGenerationLease(testId);
    return {
      ok: true,
      continue: true,
      testId,
      slug,
      completedQuestions: allQuestions.length,
      nextBatch: (nextFullPaperBatchIndex(batches, allQuestions.length) ?? batches.length) + 1,
      totalBatches: batches.length,
    };
  };

  for (let batchIdx = startBatchIdx; batchIdx < batches.length; batchIdx++) {
    const batch = batches[batchIdx];
    const batchNum = batchIdx + 1;
    allQuestions = await loadSavedQuestions(testId);
    const resumeIdx = nextFullPaperBatchIndex(batches, allQuestions.length);
    if (resumeIdx === null) {
      const msg = `Saved question count ${allQuestions.length} is not on a batch boundary.`;
      await markFailed(testId, msg);
      return { ok: false, error: msg, stage: 'SETUP' };
    }
    if (resumeIdx > batchIdx) {
      batchIdx = resumeIdx - 1;
      continue;
    }
    if (resumeIdx === batches.length) break;

    const wallElapsed = Date.now() - sessionStartedAt;
    if (wallElapsed >= FULL_PAPER_WALL_CLOCK_MS) {
      const msg = `This generation attempt exceeded the 15 minute limit after ${allQuestions.length} questions. Generate again to continue from the saved questions.`;
      await markFailed(testId, msg);
      return { ok: false, error: msg, stage: 'AI_CALL' };
    }

    const elapsed = Date.now() - reqStart;
    const budgetRemaining = MAX_DURATION_MS - elapsed;
    if (budgetRemaining < MINIMUM_REMAINING_BUDGET_MS) {
      return await pauseAndContinue();
    }

    await refreshGenerationLease(testId);

    const orderCursor = allQuestions.length + 1;
    const cached = await loadBatchOutput(testId, batchIdx);
    let batchQuestions = parseAcceptedQuestions(cached?.acceptedJson, batch.count);

    if (batchQuestions) {
      const duplicateIndexes = findBatchDuplicateIndexes(
        batchQuestions.map(toBankQuestion),
        [...seriesBank, ...allQuestions.map(toBankQuestion)],
      );
      if (duplicateIndexes.length > 0) {
        batchQuestions = null;
      }
    }

    if (!batchQuestions) {
      let aiResult = cached?.rawJson ? parseGenerationJson(cached.rawJson) : null;
      if (!aiResult) {
        const payload = {
          model: OPENAI_MODEL,
          messages: [
            { role: 'system', content: buildSystemPrompt('STRICT') },
            { role: 'user', content: buildBatchUserPrompt(batch, batchNum, batches.length, workingInput, allQuestions, seriesBank) },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.4,
          max_tokens: 16000,
        };

        const callResult = await callOpenAIOnce(payload, apiKey, budgetRemaining, corrId, batchNum);
        if (!callResult.ok) {
          if (callResult.aborted) {
            return await pauseAndContinue();
          }
          const msg = `Batch ${batchNum} OpenAI call failed: ${callResult.error}`;
          await markFailed(testId, msg);
          return { ok: false, error: msg, stage: 'AI_CALL' };
        }

        const raw = callResult.data.choices?.[0]?.message?.content ?? '';
        await saveRawBatchOutput(testId, batchIdx, raw);
        aiResult = parseGenerationJson(raw);
      }

      if (!aiResult) {
        await clearBatchOutput(testId, batchIdx);
        const msg = `Batch ${batchNum} returned invalid JSON`;
        await markFailed(testId, msg);
        return { ok: false, error: msg, stage: 'AI_CALL' };
      }

      const structVal = validateAIOutput(aiResult, batch.count);
      if (!structVal.valid) {
        await clearBatchOutput(testId, batchIdx);
        const errMsg = structVal.errors.map((e) => `${e.field}: ${e.message}`).join('; ');
        const msg = `Batch ${batchNum} schema validation failed: ${errMsg}`;
        await markFailed(testId, msg);
        return { ok: false, error: msg, stage: 'AI_CALL' };
      }

      const rawBatchQuestions = (aiResult.questions as AIQuestion[]).map((q, localIdx) => ({
        ...q,
        order: orderCursor + localIdx,
        category: batch.category,
        topic: batch.topicFocus,
      }));

      const uniqueBatch = await uniquifyBatch({
        questions: rawBatchQuestions,
        batch,
        batchNumber: batchNum,
        totalBatches: batches.length,
        input: workingInput,
        prevQuestions: allQuestions,
        seriesBank,
        apiKey,
        corrId,
        budgetRemainingMs: () => MAX_DURATION_MS - (Date.now() - reqStart),
      });
      if (!uniqueBatch.ok) {
        if (uniqueBatch.aborted) {
          return await pauseAndContinue();
        }
        await markFailed(testId, uniqueBatch.error);
        return { ok: false, error: uniqueBatch.error, stage: 'AI_CALL' };
      }
      batchQuestions = uniqueBatch.questions;
      await saveAcceptedBatchOutput(testId, batchIdx, batchQuestions);
    }

    try {
      await saveBatch(testId, batchQuestions, orderCursor);
      await clearBatchOutput(testId, batchIdx);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'DB write failed';
      await markFailed(testId, `Failed to save batch ${batchNum}: ${msg}`);
      return { ok: false, error: `Failed to save questions: ${msg}`, stage: 'DB_WRITE' };
    }

    allQuestions = await loadSavedQuestions(testId);
    await refreshGenerationLease(testId);
    opts?.onBatchComplete?.(batchNum, batches.length, allQuestions.length);

    const remainingAfterBatch = MAX_DURATION_MS - (Date.now() - reqStart);
    if (batchIdx < batches.length - 1 && remainingAfterBatch < PAUSE_REMAINING_BUDGET_MS) {
      return await pauseAndContinue();
    }
  }

  const repaired = await repairSavedDuplicates({
    testId,
    batches,
    input: workingInput,
    seriesBank,
    apiKey,
    corrId,
    budgetRemainingMs: () => MAX_DURATION_MS - (Date.now() - reqStart),
  });
  if (!repaired.ok) {
    if (repaired.aborted) {
      return await pauseAndContinue();
    }
    await markFailed(testId, repaired.error);
    return { ok: false, error: repaired.error, stage: 'AI_CALL' };
  }
  allQuestions = repaired.questions;

  const dupWarning = detectLiteralDuplicates(allQuestions);
  if (dupWarning) {
    await markFailed(testId, dupWarning);
    return { ok: false, error: dupWarning, stage: 'AI_CALL' };
  }

  const seriesDuplicate = allQuestions
    .map(toBankQuestion)
    .map((question, index) => ({ index, match: findDuplicateQuestion(question, seriesBank) }))
    .find((item) => item.match);
  if (seriesDuplicate?.match) {
    const msg = `Question ${seriesDuplicate.index + 1} repeats an earlier paper in this class and subject series.`;
    await markFailed(testId, msg);
    return { ok: false, error: msg, stage: 'AI_CALL' };
  }

  const sortedOrders = allQuestions.map((q) => q.order).sort((a, b) => a - b);
  const ordersValid = sortedOrders.every((o, i) => o === i + 1);
  if (!ordersValid || allQuestions.length !== FULL_PAPER_QUESTIONS) {
    const msg = `Internal order validation failed: got ${allQuestions.length} questions, expected ${FULL_PAPER_QUESTIONS}`;
    await markFailed(testId, msg);
    return { ok: false, error: msg, stage: 'AI_CALL' };
  }

  const generationMs = Date.now() - createdAt.getTime();
  const titles = paperTitles(workingInput);

  try {
    await db.generatedTest.update({
      where: { id: testId },
      data: {
        titleHi: titles.titleHi,
        titleEn: titles.titleEn,
        status: 'GENERATED',
        generationMs,
        errorMessage: null,
        generationLeaseUntil: null,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB write failed';
    await markFailed(testId, `DB update failed: ${msg}`);
    return { ok: false, error: `Failed to finalize paper: ${msg}`, stage: 'DB_WRITE' };
  }

  return { ok: true, continue: false, testId, slug, generationMs };
}
