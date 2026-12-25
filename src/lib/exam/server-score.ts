import type {
  AnswerSnapshot,
  CategoryResult,
  ExamResult,
  ExamTest,
  Lang,
  OptionKey,
  QuestionResult,
} from '@/types/exam';

const VALID_OPTIONS = new Set(['A', 'B', 'C', 'D', 'E']);

export function isValidOption(v: unknown): v is OptionKey {
  return typeof v === 'string' && VALID_OPTIONS.has(v);
}

export function isNullableValidOption(v: unknown): v is OptionKey | null {
  return v === null || isValidOption(v);
}

export type ServerResult = {
  score: number;
  maxScore: number;
  correct: number;
  wrong: number;
  optionE: number;
  unanswered: number;
  attempted: number;
  accuracy: number;
  percentage: number;
  timeUsedSeconds: number;
  answers: AnswerSnapshot[];
  topicBreakdown: CategoryResult[];
};

export function recalculate(
  test: ExamTest,
  rawAnswers: Record<string, OptionKey | null>,
  startedAt: Date,
  submittedAt: Date,
): ServerResult | { error: string } {
  const { config, questions } = test;
  const { marks } = config;

  const knownIds = new Set(questions.map((q) => q.id));
  for (const qid of Object.keys(rawAnswers)) {
    if (!knownIds.has(qid)) return { error: `Unknown questionId: ${qid}` };
  }

  const answers: AnswerSnapshot[] = questions.map((q) => {
    const selected = rawAnswers[q.id] ?? null;

    let status: AnswerSnapshot['status'];
    let marksAwarded: number;

    if (selected === null) {
      status = 'unanswered';
      marksAwarded = marks.unanswered;
    } else if (selected === 'E') {
      status = 'optionE';
      marksAwarded = marks.optionE;
    } else if (selected === q.correctOption) {
      status = 'correct';
      marksAwarded = marks.correct;
    } else {
      status = 'wrong';
      marksAwarded = marks.wrong;
    }

    return {
      questionId: q.id,
      selectedOption: selected,
      correctOption: q.correctOption,
      status,
      marksAwarded,
    };
  });

  const correct = answers.filter((a) => a.status === 'correct').length;
  const wrong = answers.filter((a) => a.status === 'wrong').length;
  const optionE = answers.filter((a) => a.status === 'optionE').length;
  const unanswered = answers.filter((a) => a.status === 'unanswered').length;
  const attempted = correct + wrong + optionE;

  const rawScore = answers.reduce((s, a) => s + a.marksAwarded, 0);
  const score = Math.round(rawScore * 100) / 100;
  const maxScore = config.totalQuestions * marks.correct;
  const accuracy = attempted > 0 ? Math.round((correct / attempted) * 1000) / 10 : 0;
  const percentage = Math.round((score / maxScore) * 1000) / 10;

  const durationMs = config.durationMinutes * 60 * 1000;
  const elapsedMs = submittedAt.getTime() - startedAt.getTime();
  const timeUsedSeconds = Math.round(Math.min(Math.max(elapsedMs, 0), durationMs) / 1000);

  const catMap = new Map<string, CategoryResult>();
  for (const a of answers) {
    const cat = questions.find((q) => q.id === a.questionId)?.category ?? 'General';
    if (!catMap.has(cat)) {
      catMap.set(cat, { category: cat, total: 0, correct: 0, wrong: 0, optionE: 0, unanswered: 0 });
    }
    const c = catMap.get(cat)!;
    c.total++;
    if (a.status === 'correct') c.correct++;
    else if (a.status === 'wrong') c.wrong++;
    else if (a.status === 'optionE') c.optionE++;
    else c.unanswered++;
  }

  return {
    score,
    maxScore,
    correct,
    wrong,
    optionE,
    unanswered,
    attempted,
    accuracy,
    percentage,
    timeUsedSeconds,
    answers,
    topicBreakdown: Array.from(catMap.values()),
  };
}

export function toExamResult(
  test: ExamTest,
  result: ServerResult,
  language: Lang,
  sessionId: string,
  completedAt: number,
): ExamResult {
  const questions: QuestionResult[] = result.answers.map((a) => ({
    questionId: a.questionId,
    selectedOption: a.selectedOption,
    correctOption: a.correctOption,
    status: a.status,
    marksAwarded: a.marksAwarded,
    markedForReview: false,
    category: test.questions.find((q) => q.id === a.questionId)?.category ?? 'General',
  }));

  return {
    sessionId,
    testId: test.id,
    language,
    score: result.score,
    maxScore: result.maxScore,
    correct: result.correct,
    wrong: result.wrong,
    optionE: result.optionE,
    unanswered: result.unanswered,
    attempted: result.attempted,
    accuracy: result.accuracy,
    timeUsedMs: result.timeUsedSeconds * 1000,
    totalTimeMs: test.config.durationMinutes * 60 * 1000,
    questions,
    categoryResults: result.topicBreakdown,
    completedAt,
  };
}

/** Guest score payload: totals and per-question status, without the answer key. */
export function toGuestScore(result: ServerResult) {
  return {
    score: result.score,
    maxScore: result.maxScore,
    correct: result.correct,
    wrong: result.wrong,
    optionE: result.optionE,
    unanswered: result.unanswered,
    attempted: result.attempted,
    accuracy: result.accuracy,
    percentage: result.percentage,
    timeUsedSeconds: result.timeUsedSeconds,
    topicBreakdown: result.topicBreakdown,
    answers: result.answers.map((a) => ({
      questionId: a.questionId,
      selectedOption: a.selectedOption,
      status: a.status,
      marksAwarded: a.marksAwarded,
    })),
  };
}
