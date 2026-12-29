'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import { PaidLogin } from '@/components/PaidLogin';
import { PAPER_LEVEL_LABELS, PAPER_LEVELS, paidSeriesHref, type PaperLevel } from '@/content/exams/tre4/paper';
import { tre4SubjectsByCategory } from '@/content/exams/tre4/subjects';
import { difficultyLabelHi, languageLabelHi, seriesPaperName } from '@/lib/paid/paper-series';

function seriesBackHref(test: { subject: string; paperLevel: string | null }): Route {
  const subject = tre4SubjectsByCategory[test.subject];
  if (subject && test.paperLevel && (PAPER_LEVELS as readonly string[]).includes(test.paperLevel)) {
    return paidSeriesHref(test.paperLevel as PaperLevel, subject.slug) as Route;
  }
  return '/paid';
}

export type PaidPaperPublic = {
  slug: string;
  subject: string;
  titleEn: string;
  titleHi: string;
  seriesNumber: number | null;
  difficulty: string;
  paperLanguage: string | null;
  paperLevel: string | null;
  priceRupees: number;
  durationMinutes: number;
  accessDays: number;
  questionCount: number;
};

type AccessState = {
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
      script.onerror = () => reject(new Error('चेकआउट लोड नहीं हो सका।'));
      document.body.appendChild(script);
    });
  }
  if (!w.Cashfree) throw new Error('Cashfree SDK उपलब्ध नहीं है।');
  return w.Cashfree({ mode });
}

export function PaidPaperClient({
  slug,
  paper,
}: {
  slug: string;
  paper: PaidPaperPublic;
}) {
  const [access, setAccess] = useState<AccessState | null>(null);
  const [error, setError] = useState('');
  const [phone, setPhone] = useState('');
  const [paying, setPaying] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/paid-papers/${slug}`);
    const body = (await res.json()) as AccessState & { error?: string };
    if (!res.ok) {
      setError(body.error ?? 'पेपर नहीं मिला।');
      return;
    }
    setAccess({
      signedIn: body.signedIn,
      email: body.email,
      hasAccess: body.hasAccess,
      expiresAt: body.expiresAt,
    });
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const level = paper.paperLevel && (PAPER_LEVELS as readonly string[]).includes(paper.paperLevel)
    ? PAPER_LEVEL_LABELS[paper.paperLevel as PaperLevel]
    : null;
  const subjectInfo = tre4SubjectsByCategory[paper.subject];
  const displayName = paper.seriesNumber
    ? seriesPaperName({
        seriesNumber: paper.seriesNumber,
        levelEn: level?.en,
        levelHi: level?.hi,
        subjectEn: subjectInfo?.label ?? paper.subject,
        subjectHi: subjectInfo?.labelHi ?? paper.subject,
      })
    : { en: paper.titleEn, hi: paper.titleHi || paper.titleEn };

  const buy = async () => {
    setPaying(true);
    setError('');
    try {
      const res = await fetch(`/api/paid-papers/${slug}/orders`, {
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
        setError(body.error ?? 'पेमेंट शुरू नहीं हो सका।');
        return;
      }
      if (body.alreadyOwned) {
        await load();
        return;
      }
      if (!body.paymentSessionId) {
        setError('पेमेंट सेशन नहीं मिला।');
        return;
      }
      const cashfree = await loadCashfree(body.mode === 'production' ? 'production' : 'sandbox');
      await cashfree.checkout({ paymentSessionId: body.paymentSessionId, redirectTarget: '_self' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'पेमेंट पूरा नहीं हुआ।');
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="container py-10 max-w-2xl mx-auto">
      <Link href={seriesBackHref(paper)} className="text-sm text-slate-600">
        ← टेस्ट सीरीज
      </Link>
      <p className="text-xs font-semibold text-brand-700 mt-4">
        {paper.paperLevel && (PAPER_LEVELS as readonly string[]).includes(paper.paperLevel)
          ? `${PAPER_LEVEL_LABELS[paper.paperLevel as PaperLevel].en} · `
          : ''}
        {paper.subject}
      </p>
      <h1 className="text-2xl font-extrabold text-slate-900 mt-1">{displayName.en}</h1>
      <p className="text-sm text-slate-600 mt-1">{displayName.hi}</p>
      <p className="text-sm text-slate-600 mt-3">
        {difficultyLabelHi(paper.difficulty)}
        {languageLabelHi(paper.paperLanguage) ? ` · ${languageLabelHi(paper.paperLanguage)}` : ''}
        {' · '}
        ₹{paper.priceRupees} · {paper.questionCount} प्रश्न · {paper.durationMinutes} मिनट · {paper.accessDays} दिन एक्सेस
      </p>

      {!access && !error && (
        <p className="mt-6 text-sm text-slate-600" role="status">
          खरीद की स्थिति जाँच रहे हैं…
        </p>
      )}
      {error && !access && <p className="mt-6 text-sm text-red-600">{error}</p>}

      {access?.hasAccess ? (
        <div className="card p-6 mt-6">
          <p className="text-green-700 font-semibold">इस पेपर का एक्सेस आपके पास है।</p>
          {access.expiresAt && (
            <p className="text-sm text-slate-600 mt-1">
              एक्सेस {new Date(access.expiresAt).toLocaleString('hi-IN')} तक
            </p>
          )}
          <Link href={`/tre4/${paper.slug}/instructions`} className="btn-primary inline-flex mt-4">
            पेपर शुरू करें
          </Link>
        </div>
      ) : access && !access.signedIn ? (
        <div className="mt-8">
          <PaidLogin onSuccess={() => void load()} />
        </div>
      ) : access ? (
        <div className="card p-6 mt-6">
          <p className="text-sm text-slate-600 mb-3">साइन इन: {access.email}</p>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">मोबाइल नंबर</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-slate-300"
            placeholder="10 अंकों का मोबाइल नंबर"
            inputMode="numeric"
          />
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          <button onClick={() => void buy()} disabled={paying} className="btn-primary w-full mt-4 py-3">
            {paying ? 'चेकआउट खुल रहा है…' : `₹${paper.priceRupees} भुगतान करें`}
          </button>
        </div>
      ) : null}
    </div>
  );
}
