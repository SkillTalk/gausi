/**
 * Compact prompts for full-paper generation.
 *
 * The model writes the questions. Duplicate rejection stays on the server,
 * which already compares every new question with the full class-subject series.
 * These prompts send only a short fact list, so later batches and repair calls
 * do not resend the whole paper.
 */

import {
  PAPER_LEVEL_LABELS,
  type PaperBatchSpec,
  type PaperLevel,
} from '@/content/exams/tre4/paper';
import {
  questionBankPart,
  type BankQuestion,
} from '@/lib/admin/question-uniqueness';
import type { AIQuestion } from '@/types/generated-test';

export const PROMPT_AVOID_LIMIT = 16;

export type FullPaperPromptInput = {
  exam: string;
  paperLevel: PaperLevel;
  difficulty: string;
};

export type ReplacementCollision = {
  rejected: string;
  used: string;
};

const DIFFICULTY_NOTES: Record<string, string> = {
  Beginner: 'Use simple, basic concepts. Avoid tricky wording.',
  Easy: 'Use straightforward concepts. Questions require basic recall.',
  Moderate: 'Mix basic recall with applied understanding.',
  Hard: 'Include nuanced details, subtle distinctions, and multi-step reasoning.',
  'Very Hard':
    'Use statement evaluation, assertion-reason, and close-alternative distractors. Keep exactly one correct answer.',
  Mixed: 'Include a balanced mix of difficulty levels appropriate for BPSC TRE 4.',
};

const JSON_SCHEMA = `{
  "titleHi": "<unused>",
  "titleEn": "<unused>",
  "questions": [
    {
      "order": 1,
      "category": "<category>",
      "topic": "<topic>",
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
}`;

function answerText(question: {
  optionAEn: string;
  optionBEn: string;
  optionCEn: string;
  optionDEn: string;
  correctOption: string;
}): string {
  const options: Record<string, string> = {
    A: question.optionAEn,
    B: question.optionBEn,
    C: question.optionCEn,
    D: question.optionDEn,
  };
  return options[question.correctOption] ?? '';
}

export function compactAvoidFact(questionEn: string, answerEn: string): string {
  const stem = questionEn.replace(/\s+/g, ' ').trim();
  const clipped = stem.length > 88 ? `${stem.slice(0, 85)}...` : stem;
  const answer = answerEn.replace(/\s+/g, ' ').trim();
  return answer ? `${clipped} [${answer}]` : clipped;
}

function paperAvoidFacts(questions: AIQuestion[], part: PaperBatchSpec['part']): string[] {
  return questions
    .filter((question) => questionBankPart(question.category) === part)
    .slice(-PROMPT_AVOID_LIMIT)
    .map((question) => compactAvoidFact(question.questionEn, answerText(question)));
}

function seriesAvoidFacts(bank: BankQuestion[], part: PaperBatchSpec['part']): string[] {
  return bank
    .filter((question) => questionBankPart(question.category) === part)
    .slice(0, PROMPT_AVOID_LIMIT)
    .map((question) => compactAvoidFact(question.questionEn, answerText(question)));
}

function avoidBlock(title: string, facts: string[]): string[] {
  if (facts.length === 0) return [];
  return ['', title, ...facts.map((fact, index) => `${index + 1}. ${fact}`), ''];
}

function sharedPromptLines(
  batch: PaperBatchSpec,
  input: FullPaperPromptInput,
  questionCount: number,
): string[] {
  return [
    `Generate exactly ${questionCount} unique bilingual MCQ questions for a BPSC TRE 4 full paper.`,
    'The server will remap these to the correct global order.',
    'Each question must test a different fact. Put the tested word, sentence, number, or place inside the question text.',
    'The server rejects any question that repeats a fact already used in this paper or in an earlier paper of this same class and subject series.',
    '',
    `Exam: ${input.exam}`,
    `Class level: ${PAPER_LEVEL_LABELS[input.paperLevel].en}`,
    `Paper part: ${batch.part}`,
    `Focus: ${batch.topicFocus}`,
    `Difficulty: ${input.difficulty}`,
    `Difficulty guidance: ${DIFFICULTY_NOTES[input.difficulty] ?? DIFFICULTY_NOTES.Mixed}`,
    '',
    'SYLLABUS SCOPE (every question must comply):',
    batch.scope,
  ];
}

function schemaLines(batch: PaperBatchSpec, questionCount: number): string[] {
  return [
    'Return ONLY this JSON:',
    JSON_SCHEMA.replace('"<category>"', `"${batch.category}"`).replace(
      '"<topic>"',
      `"${batch.topicFocus}"`,
    ),
    `Generate all ${questionCount} questions now. correctOption must be one of: A, B, C, D — never E.`,
  ];
}

export function buildBatchUserPrompt(
  batch: PaperBatchSpec,
  batchNumber: number,
  totalBatches: number,
  input: FullPaperPromptInput,
  prevQuestions: AIQuestion[],
  seriesBank: BankQuestion[],
  questionCount = batch.count,
): string {
  return [
    ...sharedPromptLines(batch, input, questionCount),
    `This is batch ${batchNumber} of ${totalBatches}. Use orders 1 through ${questionCount}.`,
    ...avoidBlock(
      'ALREADY USED FACTS FROM THIS PAPER. Do not ask these again:',
      paperAvoidFacts(prevQuestions, batch.part),
    ),
    ...avoidBlock(
      'ALREADY USED FACTS FROM EARLIER PAPERS IN THIS SERIES. Do not ask these again:',
      seriesAvoidFacts(seriesBank, batch.part),
    ),
    ...schemaLines(batch, questionCount),
  ].join('\n');
}

export function buildReplacementUserPrompt(
  batch: PaperBatchSpec,
  input: FullPaperPromptInput,
  questionCount: number,
  collisions: ReplacementCollision[],
): string {
  return [
    ...sharedPromptLines(batch, input, questionCount),
    'REPLACEMENT TASK: the questions below were rejected because they repeat an earlier question.',
    'Write different facts. Do not rephrase a rejected question or the question it collided with.',
    ...collisions.map(
      (item, index) =>
        `${index + 1}. REJECTED: ${item.rejected}\n   ALREADY USED: ${item.used}`,
    ),
    '',
    ...schemaLines(batch, questionCount),
  ].join('\n');
}
