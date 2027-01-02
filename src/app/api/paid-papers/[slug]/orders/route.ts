import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isStudentSession, requireStudent } from '@/lib/student/auth';
import { getActiveGeneratedAccess, normalizePhone, saveUserPhone } from '@/lib/paid/access';
import { getPublishedGeneratedAccessMeta } from '@/lib/paid/generated-access';
import {
  cashfreeConfigured,
  createCashfreeOrder,
  getCashfreeEnv,
  siteOrigin,
} from '@/lib/cashfree';

export const runtime = 'nodejs';

export async function POST(
  req: NextRequest,
  { params }: { params: { slug: string } },
) {
  const student = await requireStudent(req);
  if (!isStudentSession(student)) return student;

  if (!cashfreeConfigured()) {
    return NextResponse.json({ error: 'Payments are not configured yet.' }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const phone = normalizePhone(
    typeof body === 'object' && body !== null && 'phone' in body
      ? String((body as { phone: unknown }).phone)
      : '',
  );
  if (!phone) {
    return NextResponse.json({ error: 'Enter a valid 10-digit mobile number.' }, { status: 422 });
  }

  await saveUserPhone(student.userId, phone);

  const test = await getPublishedGeneratedAccessMeta({ slug: params.slug });
  if (!test || !test.isPaid) {
    return NextResponse.json({ error: 'Paid paper not found' }, { status: 404 });
  }

  const existing = await getActiveGeneratedAccess(student.userId, test.id);
  if (existing) {
    return NextResponse.json({ alreadyOwned: true, expiresAt: existing.expiresAt });
  }

  const cashfreeOrderId = `gausi_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const origin = process.env.NODE_ENV === 'production' ? siteOrigin() : 'http://localhost:3000';

  const order = await db.paymentOrder.create({
    data: {
      userId: student.userId,
      generatedTestId: test.id,
      cashfreeOrderId,
      amountPaise: test.pricePaise,
      customerPhone: phone,
    },
  });

  try {
    const cf = await createCashfreeOrder({
      orderId: cashfreeOrderId,
      amountRupees: test.pricePaise / 100,
      customerId: student.userId,
      customerEmail: student.email,
      customerPhone: phone,
      returnUrl: `${origin}/paid/return?order_id=${encodeURIComponent(cashfreeOrderId)}`,
      notifyUrl: `${origin}/api/webhooks/cashfree`,
    });

    if (!cf.payment_session_id) {
      throw new Error('Cashfree did not return a payment session.');
    }

    return NextResponse.json({
      orderId: order.id,
      cashfreeOrderId,
      paymentSessionId: cf.payment_session_id,
      mode: getCashfreeEnv(),
    });
  } catch (err) {
    await db.paymentOrder.update({
      where: { id: order.id },
      data: { status: 'FAILED' },
    });
    console.error('[PAID PAPER ORDER]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Could not start payment.' }, { status: 502 });
  }
}
