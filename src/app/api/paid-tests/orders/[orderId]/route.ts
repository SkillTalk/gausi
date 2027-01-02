import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isStudentSession, requireStudent } from '@/lib/student/auth';
import { cashfreeConfigured, getCashfreeOrder } from '@/lib/cashfree';
import { markOrderPaid } from '@/lib/paid/access';
import { sendPurchaseConfirmation } from '@/lib/paid/purchase-email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { orderId: string } },
) {
  const student = await requireStudent(req);
  if (!isStudentSession(student)) return student;

  const order = await db.paymentOrder.findUnique({
    where: { cashfreeOrderId: params.orderId },
    include: {
      paidTest: { select: { slug: true, titleEn: true } },
      generatedTest: { select: { slug: true, titleEn: true } },
    },
  });
  if (!order || order.userId !== student.userId) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }

  if (order.status !== 'PAID' && cashfreeConfigured()) {
    try {
      const cf = await getCashfreeOrder(order.cashfreeOrderId);
      if (cf.order_status === 'PAID') {
        await markOrderPaid(order.cashfreeOrderId);
      }
    } catch (err) {
      console.error('[PAID ORDER STATUS]', err instanceof Error ? err.message : err);
    }
  } else if (order.status === 'PAID') {
    try {
      await sendPurchaseConfirmation(order.id);
    } catch (err) {
      console.error('[PAID EMAIL]', err instanceof Error ? err.message : err);
    }
  }

  const fresh = await db.paymentOrder.findUnique({
    where: { id: order.id },
    include: {
      paidTest: { select: { slug: true, titleEn: true } },
      generatedTest: { select: { slug: true, titleEn: true } },
    },
  });

  const generated = fresh?.generatedTest ?? order.generatedTest;
  const paid = fresh?.paidTest ?? order.paidTest;

  return NextResponse.json({
    status: fresh?.status ?? order.status,
    slug: generated?.slug ?? paid?.slug ?? null,
    title: generated?.titleEn ?? paid?.titleEn ?? null,
    kind: generated ? 'paper' : 'subjective',
  });
}
