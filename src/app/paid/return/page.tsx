'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { PageLoading } from '@/components/PageLoading';
import { clearCachedPaperAccess } from '@/lib/paid/paper-access-cache';

function ReturnInner() {
  const params = useSearchParams();
  const router = useRouter();
  const orderId = params.get('order_id');
  const [message, setMessage] = useState('Confirming payment…');

  useEffect(() => {
    if (!orderId) {
      setMessage('Missing order id.');
      return;
    }
    void (async () => {
      const res = await fetch(`/api/paid-tests/orders/${encodeURIComponent(orderId)}`);
      const data = (await res.json()) as { status?: string; slug?: string; kind?: string; error?: string };
      if (!res.ok) {
        setMessage(data.error ?? 'Could not confirm payment.');
        return;
      }
      if (data.status === 'PAID' && data.slug) {
        clearCachedPaperAccess(data.slug);
        router.replace(data.kind === 'paper' ? `/tre4/${data.slug}/instructions` : `/paid/${data.slug}`);
        return;
      }
      setMessage('Payment is not confirmed yet. If money was deducted, wait a minute and refresh.');
    })();
  }, [orderId, router]);

  return (
    <div className="container py-14 max-w-lg mx-auto text-center">
      <p className="text-slate-700">{message}</p>
      <Link href="/paid" className="btn-secondary inline-flex mt-6">Back to paid tests</Link>
    </div>
  );
}

export default function PaidReturnPage() {
  return (
    <Suspense fallback={<PageLoading label="पेमेंट जाँच हो रही है…" />}>
      <ReturnInner />
    </Suspense>
  );
}
