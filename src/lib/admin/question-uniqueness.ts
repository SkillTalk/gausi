/**
 * Cross-paper uniqueness checks for TRE 4 full-paper generation.
 *
 * A series is one class + one subject paper track:
 *   Class 1–5 → all Class 1–5 full papers
 *   Class 6–12 → same class and same subject, e.g. Class 11–12 Computer Science
 *
 * Language, GS, and subject questions are compared only with the same part.
 */

export type QuestionBankPart = 'LANGUAGE' | 'GENERAL_STUDIES' | 'SUBJECT';

export type BankQuestion = {
  category: string;
  questionEn: string;
  questionHi: string;
  optionAEn: string;
  optionBEn: string;
  optionCEn: string;
  optionDEn: string;
  correctOption: string;
};

export type DuplicateMatch = {
  kind: 'exact' | 'near' | 'same-fact';
  existing: BankQuestion;
};

const STOPWORDS = new Set([
  'a', 'an', 'the', 'of', 'to', 'in', 'on', 'for', 'is', 'are', 'was', 'were',
  'which', 'what', 'who', 'whom', 'whose', 'how', 'why', 'and', 'or', 'from',
  'by', 'with', 'as', 'at', 'be', 'this', 'that', 'these', 'those', 'following',
  'does', 'do', 'did', 'can', 'could', 'should', 'would', 'will', 'shall',
]);

export function questionBankPart(category: string): QuestionBankPart {
  if (category.startsWith('Language')) return 'LANGUAGE';
  if (category.startsWith('General Studies')) return 'GENERAL_STUDIES';
  return 'SUBJECT';
}

export function normalizeQuestionText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(value: string): Set<string> {
  return new Set(
    normalizeQuestionText(value)
      .split(' ')
      .filter((token) => token.length > 1 && !STOPWORDS.has(token)),
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  return intersection / (a.size + b.size - intersection);
}

function correctAnswerText(question: BankQuestion): string {
  const options: Record<string, string> = {
    A: question.optionAEn,
    B: question.optionBEn,
    C: question.optionCEn,
    D: question.optionDEn,
  };
  return normalizeQuestionText(options[question.correctOption] ?? '');
}

export function findDuplicateQuestion(
  candidate: BankQuestion,
  existing: BankQuestion[],
): DuplicateMatch | null {
  const candidatePart = questionBankPart(candidate.category);
  const candidateEn = normalizeQuestionText(candidate.questionEn);
  const candidateHi = normalizeQuestionText(candidate.questionHi);
  const candidateTokensEn = tokens(candidate.questionEn);
  const candidateTokensHi = tokens(candidate.questionHi);
  const candidateAnswer = correctAnswerText(candidate);

  for (const item of existing) {
    if (questionBankPart(item.category) !== candidatePart) continue;

    const existingEn = normalizeQuestionText(item.questionEn);
    const existingHi = normalizeQuestionText(item.questionHi);
    if (
      (candidateEn && candidateEn === existingEn) ||
      (candidateHi && candidateHi === existingHi)
    ) {
      return { kind: 'exact', existing: item };
    }

    const similarity = Math.max(
      jaccard(candidateTokensEn, tokens(item.questionEn)),
      jaccard(candidateTokensHi, tokens(item.questionHi)),
    );
    if (similarity >= 0.75) {
      return { kind: 'near', existing: item };
    }

    const existingAnswer = correctAnswerText(item);
    if (
      candidateAnswer.length > 2 &&
      candidateAnswer === existingAnswer &&
      similarity >= 0.45
    ) {
      return { kind: 'same-fact', existing: item };
    }
  }

  return null;
}

export function findBatchDuplicateIndexes(
  questions: BankQuestion[],
  bank: BankQuestion[],
): number[] {
  const accepted: BankQuestion[] = [...bank];
  const duplicates: number[] = [];

  questions.forEach((question, index) => {
    if (findDuplicateQuestion(question, accepted)) {
      duplicates.push(index);
      return;
    }
    accepted.push(question);
  });

  return duplicates;
}

export function bankPromptQuestions(
  bank: BankQuestion[],
  part: QuestionBankPart,
  limit = 40,
): string[] {
  return bank
    .filter((question) => questionBankPart(question.category) === part)
    .slice(0, limit)
    .map((question) => question.questionEn);
}
