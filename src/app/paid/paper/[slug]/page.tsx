'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import { PaidLogin } from '@/components/PaidLogin';
import { PAPER_LEVELS, paidSeriesHref, type PaperLevel } from '@/content/exams/tre4/paper';
import { tre4SubjectsByCategory } from '@/content/exams/tre4/subjects';

function seriesBackHref(test: { subject: string; paperLevel: string | null }): Route {
  const subject = tre4SubjectsByCategory[test.subject];
  if (subject && test.paperLevel && (PAPER_LEVELS as readonly string[]).includes(test.paperLevel)) {
    return paidSeriesHref(test.paperLevel as PaperLevel, subject.slug) as Route;
  }
  return '/paid';
}

type TestPayload = {
  test: {
    slug: string;
    subject: string;
    titleEn: string;
    seriesNumber: number | null;
    difficulty: string;
    paperLanguage: string | null;
    paperLevel: string | null;
    priceRupees: number;
    durationMinutes: number;
    accessDays: number;
    questionCount: number;
  };
  signedIn: boolean;
  email: string | null;
  hasAccess: boolean;
  expiresAt: string | null;
};

type CashfreeCheckout = {
  checkout: (opts: { paymentSessionId: string; redirectTarget?: string }) => Promise<unknown>;
};

async function loadCashfree(mode: 'sandbox' | 'production'): Promise<CashfreeCheckout> {
  const w = window as Window & { Cashfree?: (opts: { mode: string }) => CashfreeCheckout };
  if (!w.Cashfree) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Could not load Cashfree checkout.'));
      document.body.appendChild(script);
    });
  }
  if (!w.Cashfree) throw new Error('Cashfree SDK unavailable.');
  return w.Cashfree({ mode });
}

export default function PaidPaperDetailPage({ params }: { params: { slug: string } }) {
  const [data, setData] = useState<TestPayload | null>(null);
  const [error, setError] = useState('');
  const [phone, setPhone] = useState('');
  const [paying, setPaying] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/paid-papers/${params.slug}`);
    const body = (await res.json()) as TestPayload & { error?: string };
    if (!res.ok) {
      setError(body.error ?? 'Paper not found.');
      return;
    }
    setData(body);
  }, [params.slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const buy = async () => {
    setPaying(true);
    setError('');
    try {
      const res = await fetch(`/api/paid-papers/${params.slug}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const body = (await res.json()) as {
        error?: string;
        alreadyOwned?: boolean;
        paymentSessionId?: string;
        mode?: string;
      };
      if (!res.ok) {
        setError(body.error ?? 'Could not start payment.');
        return;
      }
      if (body.alreadyOwned) {
        await load();
        return;
      }
      if (!body.paymentSessionId) {
        setError('Payment session missing.');
        return;
      }
      const cashfree = await loadCashfree(body.mode === 'production' ? 'production' : 'sandbox');
      await cashfree.checkout({ paymentSessionId: body.paymentSessionId, redirectTarget: '_self' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed.');
    } finally {
      setPaying(false);
    }
  };

  if (error && !data) {
    return <div className="container py-14 text-slate-600">{error}</div>;
  }
  if (!data) {
    return <div className="container py-14 text-slate-400">Loading…</div>;
  }

  return (
    <div className="container py-10 max-w-2xl mx-auto">
      <Link href={seriesBackHref(data.test)} className="text-sm text-slate-500">
        ← Test series
      </Link>
      <p className="text-xs font-semibold text-brand-700 mt-4">{data.test.subject}</p>
      <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
        {data.test.seriesNumber ? `Paper ${data.test.seriesNumber}` : data.test.titleEn}
      </h1>
      <p className="text-sm text-slate-500 mt-1">{data.test.titleEn}</p>
      <p className="text-sm text-slate-500 mt-3">
        {data.test.difficulty}
        {data.test.paperLanguage ? ` • ${data.test.paperLanguage}` : ''}
        {' • '}
        ₹{data.test.priceRupees} • {data.test.questionCount} questions • {data.test.durationMinutes} min • {data.test.accessDays} days access
      </p>

      {data.hasAccess ? (
        <div className="card p-6 mt-6">
          <p className="text-green-700 font-semibold">You have access to this paper.</p>
          {data.expiresAt && (
            <p className="text-sm text-slate-500 mt-1">
              Access until {new Date(data.expiresAt).toLocaleString('en-IN')}
            </p>
          )}
          <Link href={`/tre4/${data.test.slug}/instructions`} className="btn-primary inline-flex mt-4">
            Start paper
          </Link>
        </div>
      ) : !data.signedIn ? (
        <div className="mt-8">
          <PaidLogin onSuccess={() => void load()} />
        </div>
      ) : (
        <div className="card p-6 mt-6">
          <p className="text-sm text-slate-600 mb-3">Signed in as {data.email}</p>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Mobile number</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-slate-300"
            placeholder="10-digit mobile number"
            inputMode="numeric"
          />
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          <button onClick={() => void buy()} disabled={paying} className="btn-primary w-full mt-4 py-3">
            {paying ? 'Opening checkout…' : `Pay ₹${data.test.priceRupees}`}
          </button>
        </div>
      )}
    </div>
  );
}
