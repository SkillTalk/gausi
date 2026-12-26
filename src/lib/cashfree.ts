import crypto from 'node:crypto';

export type CashfreeEnv = 'sandbox' | 'production';

export function getCashfreeEnv(): CashfreeEnv {
  return process.env.CASHFREE_ENV === 'production' ? 'production' : 'sandbox';
}

export function cashfreeConfigured(): boolean {
  return Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY);
}

function apiBase(): string {
  return getCashfreeEnv() === 'production'
    ? 'https://api.cashfree.com/pg'
    : 'https://sandbox.cashfree.com/pg';
}

function headers(): HeadersInit {
  const appId = process.env.CASHFREE_APP_ID;
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!appId || !secret) {
    throw new Error('Cashfree is not configured.');
  }
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'x-client-id': appId,
    'x-client-secret': secret,
    'x-api-version': '2025-01-01',
  };
}

export type CreateCashfreeOrderInput = {
  orderId: string;
  amountRupees: number;
  customerId: string;
  customerEmail: string;
  customerPhone: string;
  returnUrl: string;
  notifyUrl: string;
};

export type CashfreeOrder = {
  order_id: string;
  order_status: string;
  payment_session_id?: string;
  order_amount?: number;
};

export async function createCashfreeOrder(input: CreateCashfreeOrderInput): Promise<CashfreeOrder> {
  const res = await fetch(`${apiBase()}/orders`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      order_id: input.orderId,
      order_amount: input.amountRupees,
      order_currency: 'INR',
      customer_details: {
        customer_id: input.customerId,
        customer_email: input.customerEmail,
        customer_phone: input.customerPhone,
      },
      order_meta: {
        return_url: input.returnUrl,
        notify_url: input.notifyUrl,
      },
    }),
  });

  const data = (await res.json().catch(() => ({}))) as CashfreeOrder & { message?: string };
  if (!res.ok) {
    throw new Error(data.message ?? `Cashfree create order failed (${res.status})`);
  }
  return data;
}

export async function getCashfreeOrder(orderId: string): Promise<CashfreeOrder> {
  const res = await fetch(`${apiBase()}/orders/${encodeURIComponent(orderId)}`, {
    method: 'GET',
    headers: headers(),
  });
  const data = (await res.json().catch(() => ({}))) as CashfreeOrder & { message?: string };
  if (!res.ok) {
    throw new Error(data.message ?? `Cashfree get order failed (${res.status})`);
  }
  return data;
}

export function verifyCashfreeWebhook(rawBody: string, timestamp: string, signature: string): boolean {
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!secret || !timestamp || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(timestamp + rawBody).digest('base64');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function siteOrigin(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.gausidigital.com').replace(/\/$/, '');
}
