import { db } from '@/lib/db';
import { sendPurchaseConfirmation } from '@/lib/paid/purchase-email';

export async function getActiveAccess(userId: string, paidTestId: string) {
  const access = await db.paidAccess.findUnique({
    where: { userId_paidTestId: { userId, paidTestId } },
  });
  if (!access) return null;
  if (access.expiresAt.getTime() <= Date.now()) return null;
  return access;
}

export async function getActiveGeneratedAccess(userId: string, generatedTestId: string) {
  const access = await db.generatedTestAccess.findUnique({
    where: { userId_generatedTestId: { userId, generatedTestId } },
  });
  if (!access) return null;
  if (access.expiresAt.getTime() <= Date.now()) return null;
  return access;
}

export async function grantPaidAccess(orderId: string): Promise<void> {
  const order = await db.paymentOrder.findUnique({
    where: { id: orderId },
    include: {
      paidTest: { select: { accessDays: true } },
      generatedTest: { select: { accessDays: true } },
    },
  });
  if (!order || order.status !== 'PAID') return;

  if (order.generatedTestId && order.generatedTest) {
    const expiresAt = new Date(Date.now() + order.generatedTest.accessDays * 24 * 60 * 60 * 1000);
    await db.generatedTestAccess.upsert({
      where: {
        userId_generatedTestId: { userId: order.userId, generatedTestId: order.generatedTestId },
      },
      update: {
        orderId: order.id,
        startsAt: new Date(),
        expiresAt,
      },
      create: {
        userId: order.userId,
        generatedTestId: order.generatedTestId,
        orderId: order.id,
        expiresAt,
      },
    });
    return;
  }

  if (!order.paidTestId || !order.paidTest) return;

  const expiresAt = new Date(Date.now() + order.paidTest.accessDays * 24 * 60 * 60 * 1000);
  await db.paidAccess.upsert({
    where: { userId_paidTestId: { userId: order.userId, paidTestId: order.paidTestId } },
    update: {
      orderId: order.id,
      startsAt: new Date(),
      expiresAt,
    },
    create: {
      userId: order.userId,
      paidTestId: order.paidTestId,
      orderId: order.id,
      expiresAt,
    },
  });
}

export async function markOrderPaid(cashfreeOrderId: string): Promise<boolean> {
  const order = await db.paymentOrder.findUnique({
    where: { cashfreeOrderId },
  });
  if (!order) return false;

  if (order.status !== 'PAID') {
    await db.paymentOrder.updateMany({
      where: { id: order.id, status: { not: 'PAID' } },
      data: { status: 'PAID', paidAt: new Date() },
    });
  }

  await grantPaidAccess(order.id);

  try {
    await sendPurchaseConfirmation(order.id);
  } catch (err) {
    console.error('[PAID EMAIL]', err instanceof Error ? err.message : err);
  }

  return true;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function normalizePhone(value: string): string | null {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return null;
}

/** Save the checkout number on the student account for later papers and admin. */
export async function saveUserPhone(userId: string, phone: string): Promise<void> {
  await db.user.update({
    where: { id: userId },
    data: { phone },
  });
}

export async function getUserPhone(userId: string): Promise<string | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { phone: true },
  });
  return user?.phone ?? null;
}
