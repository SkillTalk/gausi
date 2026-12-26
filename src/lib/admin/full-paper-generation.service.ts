/**
 * Full TRE 4 paper generation — 150 questions, 150 marks, 150 minutes.
 *
 * Questions are generated in syllabus batches whose counts match the official
 * paper: Language 30, then General Studies 120 (Class 1–5) or
 * General Studies 40 + Subject 80 (Class 6–12).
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
  PAPER_LEVEL_LABELS,
  buildFullPaperBatches,
  fullPaperQuestionCount,
  paperCategory,
  type PaperBatchSpec,
  type PaperLanguage,
  type PaperLevel,
} from '@/content/exams/tre4/paper';
import type { AIGenerationResult, AIQuestion, GeneratedDifficulty } from '@/types/generated-test';
import type { GenerationResult } from '@/lib/admin/generation.service';

const OPENAI_MODEL = 'gpt-4o';
const MINIMUM_REMAINING_BUDGET_MS = 30_000;
const MAX_DURATION_MS = 790_000;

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

type OAResp = { choices: Array<{ message: { content: string } }> };
type BatchCallResult =
  | { ok: true; data: OAResp }
  | { ok: false; error: string };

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
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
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
      lastError = err instanceof Error ? err.message : 'Network error';
      if (attempt >= MAX_RETRIES) break;
      const waitMs = 2000 * Math.pow(2, attempt);
      if (totalWaited + waitMs + MINIMUM_REMAINING_BUDGET_MS > budgetRemainingMs) break;
      await sleep(waitMs);
      totalWaited += waitMs;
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
    .update({ where: { id: testId }, data: { status: 'DRAFT', errorMessage } })
    .catch(() => {});
}

function paperTitles(input: FullPaperInput): { titleHi: string; titleEn: string } {
  const level = PAPER_LEVEL_LABELS[input.paperLevel];
  if (input.paperLevel === 'CLASS_1_5') {
    return {
      titleHi: `${level.hi} पूर्ण प्रश्नपत्र — भाषा + सामान्य अध्ययन`,
      titleEn: `${level.en} Full Paper — Language + General Studies`,
    };
  }
  return {
    titleHi: `${level.hi} ${input.subjectLabel} पूर्ण प्रश्नपत्र`,
    titleEn: `${level.en} ${input.subjectLabel} Full Paper`,
  };
}

function buildBatchUserPrompt(
  batch: PaperBatchSpec,
  batchNumber: number,
  totalBatches: number,
  input: FullPaperInput,
  prevQuestions: AIQuestion[],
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
          'DO NOT REPEAT THESE QUESTIONS:',
          ...prevQuestions.map((q, i) => `${i + 1}. ${q.questionEn}`),
          '',
        ].join('\n')
      : '';

  return [
    `Generate exactly ${batch.count} unique bilingual MCQ questions for a BPSC TRE 4 full paper.`,
    `This is batch ${batchNumber} of ${totalBatches}. Use orders 1 through ${batch.count}.`,
    'The server will remap these to the correct global order.',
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
    `Generate all ${batch.count} questions now. correctOption must be one of: A, B, C, D — never E.`,
  ].join('\n');
}

export async function generateFullPaper(
  input: FullPaperInput,
  apiKey: string,
  opts?: { onBatchComplete?: (batchNum: number, totalBatches: number, totalQuestions: number) => void },
): Promise<GenerationResult> {
  const reqStart = Date.now();
  const corrId = `paper-${Date.now().toString(36)}`;
  const batches = buildFullPaperBatches(input.paperLevel, input.language, input.subjectLabel);
  const plannedCount = fullPaperQuestionCount(batches);

  if (plannedCount !== FULL_PAPER_QUESTIONS) {
    return { ok: false, error: `Paper blueprint has ${plannedCount} questions, expected ${FULL_PAPER_QUESTIONS}.`, stage: 'SETUP' };
  }

  const category = paperCategory(input.paperLevel, input.category);
  const titles = paperTitles(input);
  const slug = generateTestSlug(category, input.topic);
  const strictScope = batches.map((b) => `${b.category} (${b.count}): ${b.topicFocus}`).join('\n');

  let testId: string;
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
        isPaid: input.isPaid,
        pricePaise: input.pricePaise,
        accessDays: input.accessDays,
      },
    });
    testId = created.id;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB create failed';
    return { ok: false, error: `Failed to create test record: ${msg}`, stage: 'SETUP' };
  }

  const allQuestions: AIQuestion[] = [];
  const aiStart = Date.now();
  let orderCursor = 1;

  for (let batchIdx = 0; batchIdx < batches.length; batchIdx++) {
    const batch = batches[batchIdx];
    const batchNum = batchIdx + 1;
    const elapsed = Date.now() - reqStart;
    const budgetRemaining = MAX_DURATION_MS - elapsed;
    if (budgetRemaining < MINIMUM_REMAINING_BUDGET_MS) {
      const msg = `Execution budget exhausted before batch ${batchNum} (elapsed=${elapsed}ms)`;
      await markFailed(testId, msg);
      return { ok: false, error: msg, stage: 'AI_CALL' };
    }

    const payload = {
      model: OPENAI_MODEL,
      messages: [
        { role: 'system', content: buildSystemPrompt('STRICT') },
        { role: 'user', content: buildBatchUserPrompt(batch, batchNum, batches.length, input, allQuestions) },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.4,
      max_tokens: 16000,
    };

    const callResult = await callOpenAIOnce(payload, apiKey, budgetRemaining, corrId, batchNum);
    if (!callResult.ok) {
      const msg = `Batch ${batchNum} OpenAI call failed: ${callResult.error}`;
      await markFailed(testId, msg);
      return { ok: false, error: msg, stage: 'AI_CALL' };
    }

    const raw = callResult.data.choices?.[0]?.message?.content ?? '';
    let aiResult: AIGenerationResult;
    try {
      aiResult = JSON.parse(raw) as AIGenerationResult;
    } catch {
      const msg = `Batch ${batchNum} returned invalid JSON`;
      await markFailed(testId, msg);
      return { ok: false, error: msg, stage: 'AI_CALL' };
    }

    const structVal = validateAIOutput(aiResult, batch.count);
    if (!structVal.valid) {
      const errMsg = structVal.errors.map((e) => `${e.field}: ${e.message}`).join('; ');
      const msg = `Batch ${batchNum} schema validation failed: ${errMsg}`;
      await markFailed(testId, msg);
      return { ok: false, error: msg, stage: 'AI_CALL' };
    }

    const batchQuestions = (aiResult.questions as AIQuestion[]).map((q, localIdx) => ({
      ...q,
      order: orderCursor + localIdx,
      category: batch.category,
      topic: batch.topicFocus,
    }));
    orderCursor += batch.count;
    allQuestions.push(...batchQuestions);
    opts?.onBatchComplete?.(batchNum, batches.length, allQuestions.length);
  }

  const dupWarning = detectLiteralDuplicates(allQuestions);
  if (dupWarning) {
    console.warn(`[${corrId}:${testId}] DUPLICATE_CHECK warning (non-fatal) | ${dupWarning}`);
  }

  const sortedOrders = allQuestions.map((q) => q.order).sort((a, b) => a - b);
  const ordersValid = sortedOrders.every((o, i) => o === i + 1);
  if (!ordersValid || allQuestions.length !== FULL_PAPER_QUESTIONS) {
    const msg = `Internal order validation failed: got ${allQuestions.length} questions, expected ${FULL_PAPER_QUESTIONS}`;
    await markFailed(testId, msg);
    return { ok: false, error: msg, stage: 'AI_CALL' };
  }

  const generationMs = Date.now() - aiStart;
  const sortedRows = allQuestions
    .sort((a, b) => a.order - b.order)
    .map((q, idx) => mapAIQuestionToDBRow(q, testId, idx + 1));

  try {
    await db.$transaction(async (tx) => {
      await tx.generatedQuestion.createMany({ data: sortedRows });
      await tx.generatedTest.update({
        where: { id: testId },
        data: {
          titleHi: titles.titleHi,
          titleEn: titles.titleEn,
          status: 'GENERATED',
          generationMs,
          errorMessage: null,
        },
      });
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB write failed';
    await markFailed(testId, `DB transaction failed: ${msg}`);
    return { ok: false, error: `Failed to save questions: ${msg}`, stage: 'DB_WRITE' };
  }

  return { ok: true, testId, slug, generationMs };
}
