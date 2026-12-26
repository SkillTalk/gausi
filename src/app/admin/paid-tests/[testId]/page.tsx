'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type Question = {
  id: string;
  order: number;
  questionEn: string;
  questionHi: string;
  modelAnswerEn: string;
  maxMarks: number;
};

type Submission = {
  id: string;
  status: string;
  submittedAt: string;
  answers: Record<string, string>;
  adminMarks: number | null;
  adminFeedback: string | null;
  user: { email: string };
};

export default function AdminPaidTestDetailPage({ params }: { params: { testId: string } }) {
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [questionEn, setQuestionEn] = useState('');
  const [questionHi, setQuestionHi] = useState('');
  const [modelAnswerEn, setModelAnswerEn] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const res = await fetch(`/api/admin/paid-tests/${params.testId}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? 'Not found');
      return;
    }
    setTitle(data.test.titleEn);
    setStatus(data.test.status);
    setQuestions(data.test.questions);
    setSubmissions(data.test.submissions);
  };

  useEffect(() => {
    void load();
    // Load once per test id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.testId]);

  const addQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/admin/paid-tests/${params.testId}/questions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionEn, questionHi, modelAnswerEn, maxMarks: 10 }),
    });
    if (res.ok) {
      setQuestionEn('');
      setQuestionHi('');
      setModelAnswerEn('');
      await load();
    }
  };

  const publish = async () => {
    const res = await fetch(`/api/admin/paid-tests/${params.testId}/publish`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? 'Publish failed');
    else await load();
  };

  const review = async (id: string, adminMarks: number, adminFeedback: string) => {
    await fetch(`/api/admin/paid-submissions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminMarks, adminFeedback }),
    });
    await load();
  };

  return (
    <div className="space-y-8">
      <Link href="/admin/paid-tests" className="text-sm text-slate-500">← Paid tests</Link>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">{title}</h1>
          <p className="text-sm text-slate-500">{status}</p>
        </div>
        {status !== 'PUBLISHED' && (
          <button onClick={() => void publish()} className="bg-brand-600 text-white px-4 py-2 rounded-xl text-sm font-semibold">
            Publish
          </button>
        )}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}

      <form onSubmit={addQuestion} className="bg-white border rounded-2xl p-5 space-y-3">
        <h2 className="font-bold">Add question</h2>
        <textarea className="w-full border rounded-xl px-3 py-2" value={questionEn} onChange={(e) => setQuestionEn(e.target.value)} placeholder="English question" />
        <textarea className="w-full border rounded-xl px-3 py-2" value={questionHi} onChange={(e) => setQuestionHi(e.target.value)} placeholder="Hindi question" />
        <textarea className="w-full border rounded-xl px-3 py-2" value={modelAnswerEn} onChange={(e) => setModelAnswerEn(e.target.value)} placeholder="Model answer" />
        <button className="bg-slate-900 text-white px-4 py-2 rounded-xl text-sm">Add</button>
      </form>

      <div className="space-y-3">
        {questions.map((q) => (
          <div key={q.id} className="bg-white border rounded-2xl p-4">
            <p className="text-xs text-slate-400">Q{q.order} • {q.maxMarks} marks</p>
            <p className="font-medium mt-1">{q.questionEn}</p>
          </div>
        ))}
      </div>

      <div>
        <h2 className="font-bold mb-3">Submissions</h2>
        <div className="space-y-4">
          {submissions.map((s) => (
            <SubmissionReview key={s.id} submission={s} onSave={review} />
          ))}
        </div>
      </div>
    </div>
  );
}

function SubmissionReview({
  submission,
  onSave,
}: {
  submission: Submission;
  onSave: (id: string, marks: number, feedback: string) => Promise<void>;
}) {
  const [marks, setMarks] = useState(String(submission.adminMarks ?? ''));
  const [feedback, setFeedback] = useState(submission.adminFeedback ?? '');
  return (
    <div className="bg-white border rounded-2xl p-4 space-y-2">
      <p className="text-sm font-semibold">{submission.user.email} • {submission.status}</p>
      <pre className="text-xs whitespace-pre-wrap text-slate-600">{JSON.stringify(submission.answers, null, 2)}</pre>
      <input className="border rounded-lg px-2 py-1 text-sm" value={marks} onChange={(e) => setMarks(e.target.value)} placeholder="Marks" />
      <textarea className="w-full border rounded-lg px-2 py-1 text-sm" value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Admin feedback" />
      <button
        className="text-sm font-semibold text-brand-700"
        onClick={() => void onSave(submission.id, Number(marks) || 0, feedback)}
      >
        Save review
      </button>
    </div>
  );
}
