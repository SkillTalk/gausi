import { beforeEach, describe, expect, it, vi, type MockedFunction } from 'vitest';
import { db } from '@/lib/db';
import { sendEmail } from '@/lib/email';

vi.mock('@/lib/db', () => ({
  db: {
    paymentOrder: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

vi.mock('@/lib/email', () => ({
  isEmailConfigured: vi.fn(() => true),
  sendEmail: vi.fn(),
}));

vi.mock('@/lib/cashfree', () => ({
  siteOrigin: () => 'https://www.gausidigital.com',
}));

import { sendPurchaseConfirmation } from '@/lib/paid/purchase-email';

const mockFindUnique = db.paymentOrder.findUnique as MockedFunction<typeof db.paymentOrder.findUnique>;
const mockUpdateMany = db.paymentOrder.updateMany as MockedFunction<typeof db.paymentOrder.updateMany>;
const mockSendEmail = sendEmail as MockedFunction<typeof sendEmail>;

function paidPaperOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: 'order-1',
    status: 'PAID',
    receiptEmailSentAt: null,
    amountPaise: 900,
    cashfreeOrderId: 'gausi_order_1',
    user: { email: 'student@example.com' },
    paidTest: null,
    generatedTest: {
      slug: 'history-paper-1',
      titleEn: 'History Paper 1',
      titleHi: 'इतिहास पेपर 1',
      accessDays: 30,
    },
    access: null,
    generatedAccess: { expiresAt: new Date('2027-02-01T00:00:00.000Z') },
    ...overrides,
  };
}

describe('sendPurchaseConfirmation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateMany.mockResolvedValue({ count: 1 } as never);
    mockSendEmail.mockResolvedValue(true);
  });

  it('emails the buyer after a successful paper purchase', async () => {
    mockFindUnique.mockResolvedValue(paidPaperOrder() as never);

    await sendPurchaseConfirmation('order-1');

    expect(mockSendEmail).toHaveBeenCalledTimes(1);
    const payload = mockSendEmail.mock.calls[0]?.[0];
    expect(payload?.to).toBe('student@example.com');
    expect(payload?.subject).toContain('Purchase successful');
    expect(payload?.text).toContain('History Paper 1');
    expect(payload?.text).toContain('₹9');
    expect(payload?.text).toContain('https://www.gausidigital.com/tre4/history-paper-1/instructions');
    expect(payload?.text).toContain('gausi_order_1');
  });

  it('does not send a second email for the same paid order', async () => {
    mockFindUnique.mockResolvedValue(
      paidPaperOrder({ receiptEmailSentAt: new Date('2027-01-02T00:00:00.000Z') }) as never,
    );

    await sendPurchaseConfirmation('order-1');

    expect(mockUpdateMany).not.toHaveBeenCalled();
    expect(mockSendEmail).not.toHaveBeenCalled();
  });

  it('does not email unpaid orders', async () => {
    mockFindUnique.mockResolvedValue(paidPaperOrder({ status: 'CREATED' }) as never);

    await sendPurchaseConfirmation('order-1');

    expect(mockSendEmail).not.toHaveBeenCalled();
  });

  it('clears the send claim when email delivery fails', async () => {
    mockFindUnique.mockResolvedValue(paidPaperOrder() as never);
    mockSendEmail.mockRejectedValue(new Error('SMTP down'));

    await expect(sendPurchaseConfirmation('order-1')).rejects.toThrow('SMTP down');
    expect(mockUpdateMany).toHaveBeenLastCalledWith({
      where: { id: 'order-1' },
      data: { receiptEmailSentAt: null },
    });
  });
});
