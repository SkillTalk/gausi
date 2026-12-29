'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PageLoading } from '@/components/PageLoading';

type Feedback = { questionId: string; marksAwarded: number; maxMarks: number; feedback: string };

export default function PaidSubmissionPage({ params }: { params: { submissionId: string } }) {
  const [data, setData] = useState<{
    status: string;
    answers: Record<string, string>;
    aiFeedback: Feedback[] | null;
    adminMarks: number | null;
    adminFeedback: string | null;
    test: {
      slug: string;
      titleEn: string;
      questions: Array<{
        id: string;
        order: number;
        questionEn: string;
        maxMarks: number;
        modelAnswerEn: string;
      }>;
    };
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const res = await fetch(`/api/paid-tests/submissions/${params.submissionId}`);
      const body = await res.json();
      if (cancelled) return;
      if (!res.ok) {
        setError(body.error ?? 'Could not load submission.');
        return;
      }
      setData(body);
      if (body.status === 'SUBMITTED') {
        setTimeout(() => void load(), 2500);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [params.submissionId]);

  if (error) return <div className="container py-14">{error}</div>;
  if (!data) return <PageLoading label="रिजल्ट खुल रहा है…" />;

  const feedbackById = new Map((data.aiFeedback ?? []).map((f) => [f.questionId, f]));

  return (
    <div className="container py-10 max-w-2xl mx-auto">
      <Link href={`/paid/${data.test.slug}`} className="text-sm text-slate-500">← Back to test</Link>
      <h1 className="text-2xl font-extrabold text-slate-900 mt-4">{data.test.titleEn}</h1>
      <p className="text-sm text-slate-500 mt-1">Status: {data.status.replace('_', ' ')}</p>
      {data.adminFeedback && (
        <div className="card p-4 mt-4">
          <p className="font-semibold">Admin review {data.adminMarks != null ? `• ${data.adminMarks} marks` : ''}</p>
          <p className="text-sm text-slate-700 mt-1">{data.adminFeedback}</p>
        </div>
      )}
      <div className="mt-6 flex flex-col gap-4">
        {data.test.questions.map((q) => {
          const fb = feedbackById.get(q.id);
          return (
            <div key={q.id} className="card p-5">
              <p className="text-xs text-slate-400">Question {q.order}</p>
              <p className="font-semibold mt-1">{q.questionEn}</p>
              <p className="text-sm text-slate-700 mt-3 whitespace-pre-wrap">{data.answers[q.id] || '—'}</p>
              {fb && (
                <p className="text-sm text-brand-800 mt-3">
                  AI: {fb.marksAwarded}/{fb.maxMarks} — {fb.feedback}
                </p>
              )}
              {q.modelAnswerEn && (
                <p className="text-sm text-slate-600 mt-2">Model answer: {q.modelAnswerEn}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
