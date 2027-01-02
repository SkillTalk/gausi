'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { PaidLogin } from '@/components/PaidLogin';
import { PageLoading } from '@/components/PageLoading';
import { CinematicPage } from '@/components/home/CinematicPage';
import styles from '@/components/home/cinematic-home-demo.module.css';

type TestPayload = {
  test: {
    slug: string;
    subject: string;
    titleEn: string;
    descriptionEn: string;
    priceRupees: number;
    durationMinutes: number;
    accessDays: number;
    questionCount: number;
  };
  signedIn: boolean;
  email: string | null;
  phone: string | null;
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

export default function PaidTestDetailPage({ params }: { params: { slug: string } }) {
  const [data, setData] = useState<TestPayload | null>(null);
  const [error, setError] = useState('');
  const [phone, setPhone] = useState('');
  const [paying, setPaying] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/paid-tests/${params.slug}`);
    if (!res.ok) {
      setError('Test not found.');
      return;
    }
    const payload = (await res.json()) as TestPayload;
    setData(payload);
    if (payload.phone) setPhone((current) => current || payload.phone || '');
  }, [params.slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const buy = async () => {
    setPaying(true);
    setError('');
    try {
      const res = await fetch(`/api/paid-tests/${params.slug}/orders`, {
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
    return (
      <CinematicPage title="Paid test" lead={error} backHref="/paid" backLabel="← Paid tests">
        <p className={styles.lead}>{error}</p>
      </CinematicPage>
    );
  }
  if (!data) {
    return <PageLoading label="पेपर खुल रहा है…" />;
  }

  return (
    <CinematicPage
      kicker={data.test.subject}
      title={data.test.titleEn}
      lead={data.test.descriptionEn || `₹${data.test.priceRupees} • ${data.test.questionCount} questions • ${data.test.durationMinutes} min • ${data.test.accessDays} days access`}
      backHref="/paid"
      backLabel="← Paid tests"
    >
      <p className={styles.cardMeta}>
        ₹{data.test.priceRupees} • {data.test.questionCount} questions • {data.test.durationMinutes} min • {data.test.accessDays} days access
      </p>

      {data.hasAccess ? (
        <div className={styles.panel}>
          <p className="text-green-700 font-semibold">You have access to this test.</p>
          {data.expiresAt && (
            <p className={styles.cardMeta}>
              Access until {new Date(data.expiresAt).toLocaleString('en-IN')}
            </p>
          )}
          <Link href={`/paid/${data.test.slug}/attempt`} className={`${styles.primary} inline-flex mt-4`}>
            Start test
          </Link>
        </div>
      ) : !data.signedIn ? (
        <div className={styles.panel}>
          <PaidLogin onSuccess={() => void load()} />
        </div>
      ) : (
        <div className={styles.panel}>
          <p className={styles.cardMeta}>Signed in as {data.email}</p>
          <label className="block text-sm font-semibold mt-3 mb-1.5">Mobile number</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-slate-300"
            placeholder="10-digit mobile number"
            inputMode="numeric"
          />
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          <button onClick={() => void buy()} disabled={paying} className={`${styles.primary} w-full mt-4 py-3`}>
            {paying ? 'Opening checkout…' : `Pay ₹${data.test.priceRupees}`}
          </button>
        </div>
      )}
    </CinematicPage>
  );
}
