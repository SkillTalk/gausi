import { NextRequest, NextResponse } from 'next/server';
import { getCashfreeOrder, verifyCashfreeWebhook } from '@/lib/cashfree';
import { markOrderPaid } from '@/lib/paid/access';
import { db } from '@/lib/db';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const timestamp = req.headers.get('x-webhook-timestamp') ?? '';
  const signature = req.headers.get('x-webhook-signature') ?? '';

  if (!verifyCashfreeWebhook(rawBody, timestamp, signature)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let payload: {
    type?: string;
    data?: { order?: { order_id?: string }; payment?: { payment_status?: string } };
  };
  try {
    payload = JSON.parse(rawBody) as typeof payload;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const orderId = payload.data?.order?.order_id;
  if (!orderId) return NextResponse.json({ ok: true });

  const local = await db.paymentOrder.findUnique({ where: { cashfreeOrderId: orderId } });
  if (!local) return NextResponse.json({ ok: true });

  try {
    const cf = await getCashfreeOrder(orderId);
    if (cf.order_status === 'PAID') {
      await markOrderPaid(orderId);
    } else if (payload.type === 'PAYMENT_FAILED_WEBHOOK' && local.status !== 'PAID') {
      await db.paymentOrder.update({
        where: { id: local.id },
        data: { status: 'FAILED' },
      });
    }
  } catch (err) {
    console.error('[CASHFREE WEBHOOK]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Verification failed' }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
