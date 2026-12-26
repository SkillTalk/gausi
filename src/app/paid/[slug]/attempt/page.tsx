'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type Question = {
  id: string;
  order: number;
  questionHi: string;
  questionEn: string;
  maxMarks: number;
};

export default function PaidAttemptPage({ params }: { params: { slug: string } }) {
  const router = useRouter();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');

  useEffect(() => {
    void (async () => {
      const res = await fetch(`/api/paid-tests/${params.slug}`);
      const data = (await res.json()) as {
        error?: string;
        hasAccess?: boolean;
        test?: { titleEn: string };
        questions?: Question[];
      };
      if (!res.ok) {
        setError(data.error ?? 'Could not load test.');
        return;
      }
      if (!data.hasAccess) {
        router.replace(`/paid/${params.slug}`);
        return;
      }
      setTitle(data.test?.titleEn ?? '');
      setQuestions(data.questions ?? []);
    })();
  }, [params.slug, router]);

  const submit = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/paid-tests/${params.slug}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });
      const data = (await res.json()) as { error?: string; submissionId?: string };
      if (!res.ok || !data.submissionId) {
        setError(data.error ?? 'Could not submit.');
        return;
      }
      router.push(`/paid/submissions/${data.submissionId}`);
    } catch {
      setError('Network error.');
    } finally {
      setSaving(false);
    }
  };

  if (error && questions.length === 0) {
    return <div className="container py-14">{error}</div>;
  }

  return (
    <div className="container py-10 max-w-2xl mx-auto">
      <Link href={`/paid/${params.slug}`} className="text-sm text-slate-500">← Back</Link>
      <h1 className="text-2xl font-extrabold text-slate-900 mt-4">{title}</h1>
      <div className="mt-6 flex flex-col gap-6">
        {questions.map((q) => (
          <div key={q.id} className="card p-5">
            <p className="text-xs text-slate-400">Question {q.order} • {q.maxMarks} marks</p>
            <p className="font-semibold text-slate-900 mt-1">{q.questionEn}</p>
            {q.questionHi && q.questionHi !== q.questionEn && (
              <p className="text-slate-600 mt-1">{q.questionHi}</p>
            )}
            <textarea
              value={answers[q.id] ?? ''}
              onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
              rows={6}
              className="w-full mt-3 px-3 py-2 rounded-xl border border-slate-300"
              placeholder="Type your answer"
            />
          </div>
        ))}
      </div>
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      <button onClick={() => void submit()} disabled={saving || questions.length === 0} className="btn-primary mt-6">
        {saving ? 'Submitting…' : 'Submit answers'}
      </button>
    </div>
  );
}
