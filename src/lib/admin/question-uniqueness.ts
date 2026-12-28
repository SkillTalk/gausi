/**
 * Cross-paper uniqueness checks for TRE 4 full-paper generation.
 *
 * A series is one class + one subject paper track:
 *   Class 1–5 → all Class 1–5 full papers
 *   Class 6–12 → same class and same subject, e.g. Class 11–12 Computer Science
 *
 * Questions are compared across Language, GS, and subject parts, because the
 * same fact can appear in more than one part of a full paper.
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
  'choose', 'select', 'correct', 'option', 'options', 'identify', 'find',
  'given', 'below', 'above', 'statement', 'statements', 'sentence', 'word',
  'words', 'means', 'meaning', 'appropriate', 'best', 'most', 'fill', 'blank',
  'complete',
  'में', 'से', 'का', 'की', 'के', 'को', 'है', 'हैं', 'था', 'थे', 'थी', 'और', 'या',
  'यह', 'वह', 'ये', 'वे', 'एक', 'ने', 'पर', 'भी', 'नहीं', 'जो', 'कि', 'लिए',
  'किस', 'क्या', 'कौन', 'कौनसा', 'कौनसी', 'निम्नलिखित', 'निम्न', 'सही', 'गलत',
  'चुनिए', 'चुनें', 'विकल्प', 'प्रश्न', 'दिए', 'गया', 'गई', 'गए', 'होता',
  'होती', 'होते', 'जिसका', 'जिसकी', 'जिसके', 'अपना', 'अपनी', 'अपने', 'सबसे',
  'द्वारा', 'साथ', 'तथा', 'अथवा', 'इनमें', 'इसका', 'इसकी', 'इसके', 'उनका',
  'उनकी', 'अर्थ', 'वाक्य', 'शब्द',
]);

const MIN_CONTENT_TOKENS = 4;
const NEAR_DUPLICATE_THRESHOLD = 0.82;
const SAME_FACT_THRESHOLD = 0.6;

export function questionBankPart(category: string): QuestionBankPart {
  if (category.startsWith('Language')) return 'LANGUAGE';
  if (category.startsWith('General Studies')) return 'GENERAL_STUDIES';
  return 'SUBJECT';
}

export function normalizeQuestionText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]+/gu, ' ')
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

function sameTokenSet(a: Set<string>, b: Set<string>): boolean {
  if (a.size === 0 || a.size !== b.size) return false;
  for (const token of a) {
    if (!b.has(token)) return false;
  }
  return true;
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
  const candidateEn = normalizeQuestionText(candidate.questionEn);
  const candidateHi = normalizeQuestionText(candidate.questionHi);
  const candidateTokensEn = tokens(candidate.questionEn);
  const candidateTokensHi = tokens(candidate.questionHi);
  const candidateAnswer = correctAnswerText(candidate);

  for (const item of existing) {
    const existingEn = normalizeQuestionText(item.questionEn);
    const existingHi = normalizeQuestionText(item.questionHi);
    if (
      (candidateEn && candidateEn === existingEn) ||
      (candidateHi && candidateHi === existingHi)
    ) {
      return { kind: 'exact', existing: item };
    }

    const existingTokensEn = tokens(item.questionEn);
    const existingTokensHi = tokens(item.questionHi);
    const sameEnglishContent = sameTokenSet(candidateTokensEn, existingTokensEn);
    const sameHindiContent = sameTokenSet(candidateTokensHi, existingTokensHi);
    if (
      (sameEnglishContent && candidateTokensEn.size >= 2) ||
      (sameHindiContent && candidateTokensHi.size >= 2)
    ) {
      return { kind: 'near', existing: item };
    }

    const similarity = Math.max(
      jaccard(candidateTokensEn, existingTokensEn),
      jaccard(candidateTokensHi, existingTokensHi),
    );
    const enoughContent =
      Math.min(candidateTokensEn.size, existingTokensEn.size) >= MIN_CONTENT_TOKENS ||
      Math.min(candidateTokensHi.size, existingTokensHi.size) >= MIN_CONTENT_TOKENS;
    if (enoughContent && similarity >= NEAR_DUPLICATE_THRESHOLD) {
      return { kind: 'near', existing: item };
    }

    const existingAnswer = correctAnswerText(item);
    const sameShortFact =
      candidateAnswer.length > 2 &&
      candidateAnswer === existingAnswer &&
      ((sameEnglishContent && candidateTokensEn.size >= 1) ||
        (sameHindiContent && candidateTokensHi.size >= 1));
    if (
      sameShortFact ||
      (candidateAnswer.length > 8 &&
        candidateAnswer === existingAnswer &&
        enoughContent &&
        similarity >= SAME_FACT_THRESHOLD)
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
  const samePart = bank.filter((question) => questionBankPart(question.category) === part);
  const otherParts = bank.filter((question) => questionBankPart(question.category) !== part);
  return [...samePart, ...otherParts]
    .slice(0, limit)
    .map((question) => question.questionEn);
}
