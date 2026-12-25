'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useTest } from '@/hooks/useTest';
import type {
  AnswerSnapshot,
  CategoryResult,
  ExamResult,
  Lang,
  PendingSubmission,
  Question,
  QuestionResult,
} from '@/types/exam';
import { ResultSummary } from '@/components/exam/ResultSummary';
import { TopicBreakdown } from '@/components/exam/TopicBreakdown';
import { WrongAnswerReview } from '@/components/exam/WrongAnswerReview';
import { AllAnswerReview } from '@/components/exam/AllAnswerReview';
import { LanguageSelector } from '@/components/exam/LanguageSelector';
import { loadPendingAttempt, clearPendingAttempt } from '@/lib/exam/pending-attempt';
import { addAttempt } from '@/lib/exam/history';

type PageProps = { params: { testSlug: string } };

type SaveStatus = 'saving' | 'saved' | 'failed' | 'guest';

type AttemptReviewResponse = {
  id: string;
  attemptNumber: number;
  result: {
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
    topicBreakdown: CategoryResult[] | null;
  };
  questions: Question[];
};

type GuestScoreResponse = {
  result: {
    score: number;
    maxScore: number;
    correct: number;
    wrong: number;
    optionE: number;
    unanswered: number;
    attempted: number;
    accuracy: number;
    timeUsedSeconds: number;
    topicBreakdown: CategoryResult[];
    answers: Array<{
      questionId: string;
      selectedOption: AnswerSnapshot['selectedOption'];
      status: AnswerSnapshot['status'];
      marksAwarded: number;
    }>;
  };
};

function toExamResult(
  testId: string,
  language: Lang,
  durationMinutes: number,
  payload: AttemptReviewResponse['result'] | GuestScoreResponse['result'],
  includeKey: boolean,
): ExamResult {
  const questions: QuestionResult[] = payload.answers.map((a) => ({
    questionId: a.questionId,
    selectedOption: a.selectedOption,
    correctOption: includeKey && 'correctOption' in a ? a.correctOption : 'A',
    status: a.status,
    marksAwarded: a.marksAwarded,
    markedForReview: false,
    category: 'General',
  }));

  return {
    sessionId: `${testId}-${Date.now()}`,
    testId,
    language,
    score: payload.score,
    maxScore: payload.maxScore,
    correct: payload.correct,
    wrong: payload.wrong,
    optionE: payload.optionE,
    unanswered: payload.unanswered,
    attempted: payload.attempted,
    accuracy: payload.accuracy,
    timeUsedMs: payload.timeUsedSeconds * 1000,
    totalTimeMs: durationMinutes * 60 * 1000,
    questions,
    categoryResults: payload.topicBreakdown ?? [],
    completedAt: Date.now(),
  };
}

async function postAttempt(pending: PendingSubmission): Promise<AttemptReviewResponse | null> {
  try {
    const res = await fetch('/api/attempts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        testId: pending.testId,
        testSlug: pending.testSlug,
        language: pending.language,
        startedAt: new Date(pending.startedAt).toISOString(),
        submittedAt: new Date(pending.submittedAt).toISOString(),
        submissionReason: pending.submissionReason,
        answers: pending.answers,
        idempotencyKey: pending.idempotencyKey,
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as AttemptReviewResponse;
  } catch {
    return null;
  }
}

async function postGuestScore(pending: PendingSubmission): Promise<GuestScoreResponse | null> {
  try {
    const res = await fetch('/api/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        testId: pending.testId,
        startedAt: new Date(pending.startedAt).toISOString(),
        submittedAt: new Date(pending.submittedAt).toISOString(),
        answers: pending.answers,
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as GuestScoreResponse;
  } catch {
    return null;
  }
}

export default function ResultPage({ params }: PageProps) {
  const { testSlug } = params;
  const { test, loading: testLoading } = useTest(testSlug);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [reviewQuestions, setReviewQuestions] = useState<Question[]>([]);
  const [lang, setLang] = useState<Lang>('hi');
  const [showReview, setShowReview] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [attemptNumber, setAttemptNumber] = useState<number | null>(null);
  const [pendingAttempt, setPendingAttempt] = useState<PendingSubmission | null>(null);
  const [scoreError, setScoreError] = useState(false);
  const hasAiKey = Boolean(process.env.NEXT_PUBLIC_AI_EXPLAIN_ENABLED);

  const applySignedInReview = useCallback((pending: PendingSubmission, saved: AttemptReviewResponse, durationMinutes: number, date: string, title: string) => {
    const examResult = toExamResult(
      pending.testId,
      pending.language === 'en' ? 'en' : 'hi',
      durationMinutes,
      saved.result,
      true,
    );
    setResult(examResult);
    setReviewQuestions(saved.questions);
    setAttemptId(saved.id);
    setAttemptNumber(saved.attemptNumber);
    setSaveStatus('saved');
    addAttempt({ id: pending.testId, title, date }, examResult);
    clearPendingAttempt();
  }, []);

  useEffect(() => {
    if (!test) return;

    const pending = loadPendingAttempt();
    setPendingAttempt(pending);
    if (!pending || pending.testSlug !== testSlug) {
      setScoreError(true);
      return;
    }

    setSaveStatus('saving');
    void (async () => {
      const sessionRes = await fetch('/api/auth/session');
      const sessionData = sessionRes.ok
        ? ((await sessionRes.json()) as { user?: { userId: string } | null })
        : { user: null };

      if (sessionData.user) {
        const saved = await postAttempt(pending);
        if (saved) {
          applySignedInReview(pending, saved, test.config.durationMinutes, test.date, test.title);
          return;
        }
        const scored = await postGuestScore(pending);
        if (scored) {
          const examResult = toExamResult(
            pending.testId,
            pending.language === 'en' ? 'en' : 'hi',
            test.config.durationMinutes,
            scored.result,
            false,
          );
          setResult(examResult);
        }
        setSaveStatus('failed');
        return;
      }

      const scored = await postGuestScore(pending);
      if (!scored) {
        setScoreError(true);
        setSaveStatus('failed');
        return;
      }
      const examResult = toExamResult(
        pending.testId,
        pending.language === 'en' ? 'en' : 'hi',
        test.config.durationMinutes,
        scored.result,
        false,
      );
      setResult(examResult);
      setSaveStatus('guest');
      addAttempt({ id: pending.testId, title: test.title, date: test.date }, examResult);
      clearPendingAttempt();
    })();
  }, [test, testSlug, applySignedInReview]);

  const handleRetrySave = useCallback(async () => {
    if (!pendingAttempt || !test) return;
    setSaveStatus('saving');
    const saved = await postAttempt(pendingAttempt);
    if (saved) {
      applySignedInReview(pendingAttempt, saved, test.config.durationMinutes, test.date, test.title);
    } else {
      setSaveStatus('failed');
    }
  }, [pendingAttempt, test, applySignedInReview]);

  if (testLoading || saveStatus === 'saving') {
    return (
      <div className="exam-surface flex items-center justify-center min-h-screen">
        <div className="text-slate-400 text-sm">Scoring your test…</div>
      </div>
    );
  }

  if (!test) {
    return (
      <div className="exam-surface flex items-center justify-center min-h-screen">
        <p className="text-slate-500">Test not found.</p>
      </div>
    );
  }

  if (scoreError || !result) {
    return (
      <div className="exam-surface flex items-center justify-center min-h-screen">
        <p className="text-slate-500">Result not found. Please complete a test first.</p>
      </div>
    );
  }

  const canReview = reviewQuestions.length > 0;
  const wrongCount = result.questions.filter(
    (q) => q.status === 'wrong' || q.status === 'optionE' || q.status === 'unanswered'
  ).length;

  return (
    <div className="exam-surface min-h-screen">
      <div className="container py-8 md:py-12 max-w-2xl mx-auto">
        <Link href="/tre4/daily" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 mb-6">
          ← Back to Daily Tests
        </Link>

        <div className="mb-6">
          <h1 className="text-2xl font-extrabold text-slate-900">{test.title}</h1>
          <div className="flex items-center gap-3 mt-1 flex-wrap">
            <p className="text-sm text-slate-500">{test.subject} • {test.date}</p>
            {attemptNumber !== null && (
              <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200">
                #{attemptNumber} Attempt
              </span>
            )}
          </div>
        </div>

        {saveStatus === 'saved' && (
          <div className="mb-4 rounded-xl bg-green-50 border border-green-100 px-4 py-3 text-sm text-green-700 flex items-center justify-between gap-2">
            <span>✓ Result saved to your history.</span>
            {attemptId && (
              <Link href={`/tre4/history/${attemptId}`} className="underline font-semibold whitespace-nowrap">
                View in History →
              </Link>
            )}
          </div>
        )}
        {saveStatus === 'failed' && (
          <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800 flex items-center justify-between gap-2">
            <span>Result not saved yet — network error.</span>
            <button onClick={handleRetrySave} className="underline font-semibold whitespace-nowrap">
              Retry Save
            </button>
          </div>
        )}
        {saveStatus === 'guest' && (
          <div className="mb-4 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-700">
            Sign in with your email to save this result and review the answers.{' '}
            <Link href="/tre4/history" className="underline font-semibold">Sign in →</Link>
          </div>
        )}

        <ResultSummary result={result} />

        <div className="mt-6">
          <TopicBreakdown categoryResults={result.categoryResults} />
        </div>

        {canReview && (
          <>
            <div className="mt-6 card p-4 flex items-center justify-between gap-4">
              <span className="text-sm text-slate-600 font-medium">Review language:</span>
              <LanguageSelector selected={lang} onChange={setLang} />
            </div>

            {wrongCount > 0 && (
              <div className="mt-6">
                <button
                  onClick={() => setShowReview((v) => !v)}
                  className="btn-secondary w-full py-3"
                >
                  {showReview ? 'Hide' : 'View'} Wrong Answers ({wrongCount})
                </button>

                {showReview && (
                  <div className="mt-4">
                    <WrongAnswerReview
                      result={result}
                      questions={reviewQuestions}
                      lang={lang}
                      hasAiKey={hasAiKey}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="mt-6">
              <button
                onClick={() => setShowAll((v) => !v)}
                className="btn-secondary w-full py-3"
              >
                {showAll ? 'Hide' : 'View'} All Answers ({result.questions.length})
              </button>

              {showAll && (
                <div className="mt-4">
                  <AllAnswerReview
                    result={result}
                    questions={reviewQuestions}
                    lang={lang}
                  />
                </div>
              )}
            </div>
          </>
        )}

        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <Link href={`/tre4/${testSlug}/instructions`} className="btn-primary flex-1 text-center">
            Retry Test
          </Link>
          <Link href="/tre4/revision" className="btn-secondary flex-1 text-center">
            My Revision List
          </Link>
          <Link href="/tre4/history" className="btn-ghost flex-1 text-center">
            All Attempts
          </Link>
        </div>
      </div>
    </div>
  );
}
