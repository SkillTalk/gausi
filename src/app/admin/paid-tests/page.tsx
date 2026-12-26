'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type PaidTestRow = {
  id: string;
  slug: string;
  subject: string;
  titleEn: string;
  status: string;
  pricePaise: number;
  _count: { questions: number; submissions: number; access: number };
};

export default function AdminPaidTestsPage() {
  const [tests, setTests] = useState<PaidTestRow[]>([]);
  const [subject, setSubject] = useState('Computer Science');
  const [titleEn, setTitleEn] = useState('');
  const [titleHi, setTitleHi] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const res = await fetch('/api/admin/paid-tests');
    if (res.ok) {
      const data = (await res.json()) as { tests: PaidTestRow[] };
      setTests(data.tests);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/admin/paid-tests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject, titleEn, titleHi, priceRupees: 9, durationMinutes: 60 }),
    });
    const data = (await res.json()) as { error?: string; test?: { id: string } };
    if (!res.ok || !data.test) {
      setError(data.error ?? 'Could not create test.');
      return;
    }
    window.location.href = `/admin/paid-tests/${data.test.id}`;
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Earlier subjective paid tests</h1>
          <p className="text-sm text-slate-500 mt-1">
            New paid papers are generated from{' '}
            <Link href="/admin/subject-tests" className="text-brand-700 font-semibold">Subject Tests</Link>
            {' '}as 150-question TRE 4 papers. This page keeps older typed-answer tests available.
          </p>
        </div>
        <Link href="/admin/tests" className="text-sm text-slate-600">← Topic Tests</Link>
      </div>

      <form onSubmit={create} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <h2 className="font-bold">Create paid test</h2>
        <input className="w-full border rounded-xl px-3 py-2" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" />
        <input className="w-full border rounded-xl px-3 py-2" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} placeholder="English title" />
        <input className="w-full border rounded-xl px-3 py-2" value={titleHi} onChange={(e) => setTitleHi(e.target.value)} placeholder="Hindi title" />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="bg-brand-600 text-white px-4 py-2 rounded-xl text-sm font-semibold">Create draft</button>
      </form>

      <div className="space-y-3">
        {tests.map((test) => (
          <Link key={test.id} href={`/admin/paid-tests/${test.id}`} className="block bg-white border rounded-2xl p-4">
            <div className="font-semibold">{test.titleEn}</div>
            <div className="text-sm text-slate-500">
              {test.subject} • {test.status} • ₹{test.pricePaise / 100} • {test._count.questions} questions • {test._count.submissions} submissions
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
