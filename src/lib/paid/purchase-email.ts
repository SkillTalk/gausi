import { db } from '@/lib/db';
import { isEmailConfigured, sendEmail } from '@/lib/email';
import { siteOrigin } from '@/lib/cashfree';
import { siteConfig } from '@/content/site';

function rupees(amountPaise: number): string {
  return `₹${(amountPaise / 100).toFixed(amountPaise % 100 === 0 ? 0 : 2)}`;
}

function formatIst(date: Date): string {
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function purchaseEmailBody(input: {
  titleEn: string;
  titleHi: string;
  amountPaise: number;
  accessDays: number;
  expiresAt: Date | null;
  startUrl: string;
  orderId: string;
}): { subject: string; text: string } {
  const expiry = input.expiresAt ? formatIst(input.expiresAt) : `${input.accessDays} days`;
  const subject = `Purchase successful | खरीद सफल — ${siteConfig.name}`;
  const text = [
    'Namaste,',
    '',
    'Aapki GAUSI purchase successful ho gayi hai.',
    'Your GAUSI purchase was successful.',
    '',
    `Paper: ${input.titleEn}`,
    `पेपर: ${input.titleHi || input.titleEn}`,
    `Amount: ${rupees(input.amountPaise)}`,
    `Access: ${input.accessDays} days, until ${expiry} IST`,
    `Start: ${input.startUrl}`,
    `Order id: ${input.orderId}`,
    '',
    'Isi email se login karke paper khol sakte ho.',
    'Sign in with this email to open the paper.',
    '',
    `Help: ${siteConfig.contact.email} or ${siteConfig.contact.phone}`,
    '',
    siteConfig.name,
    siteConfig.url,
  ].join('\n');

  return { subject, text };
}

/**
 * Send one successful-purchase email. Safe to call more than once:
 * a claimed receiptEmailSentAt stops duplicate sends, and a failed send
 * clears the claim so a later payment check can retry.
 */
export async function sendPurchaseConfirmation(orderId: string): Promise<void> {
  const order = await db.paymentOrder.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { email: true } },
      paidTest: { select: { slug: true, titleEn: true, titleHi: true, accessDays: true } },
      generatedTest: { select: { slug: true, titleEn: true, titleHi: true, accessDays: true } },
      access: { select: { expiresAt: true } },
      generatedAccess: { select: { expiresAt: true } },
    },
  });

  if (!order || order.status !== 'PAID' || order.receiptEmailSentAt) return;

  const paper = order.generatedTest ?? order.paidTest;
  if (!paper || !order.user.email) return;

  const claimed = await db.paymentOrder.updateMany({
    where: { id: order.id, status: 'PAID', receiptEmailSentAt: null },
    data: { receiptEmailSentAt: new Date() },
  });
  if (claimed.count !== 1) return;

  const startPath = order.generatedTest
    ? `/tre4/${paper.slug}/instructions`
    : `/paid/${paper.slug}`;
  const { subject, text } = purchaseEmailBody({
    titleEn: paper.titleEn,
    titleHi: paper.titleHi,
    amountPaise: order.amountPaise,
    accessDays: paper.accessDays,
    expiresAt: order.generatedAccess?.expiresAt ?? order.access?.expiresAt ?? null,
    startUrl: `${siteOrigin()}${startPath}`,
    orderId: order.cashfreeOrderId,
  });

  try {
    if (!isEmailConfigured()) {
      if (process.env.NODE_ENV !== 'production') {
        console.info(`[PAID EMAIL] ${order.user.email}\n${subject}\n${text}`);
        return;
      }
      throw new Error('Email is not configured.');
    }

    const sent = await sendEmail({ to: order.user.email, subject, text });
    if (!sent) throw new Error('Purchase email was not sent.');
  } catch (err) {
    await db.paymentOrder.updateMany({
      where: { id: order.id },
      data: { receiptEmailSentAt: null },
    });
    throw err;
  }
}
