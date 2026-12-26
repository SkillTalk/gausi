import type { Metadata } from 'next';
import { siteConfig } from '@/content/site';

export const metadata: Metadata = {
  title: 'Refund and Cancellation Policy',
  description: `Refund and cancellation policy for ${siteConfig.name} paid subjective tests.`,
  alternates: { canonical: '/refund' },
};

export default function RefundPage() {
  return (
    <section className="container pt-10 pb-16">
      <h1 className="text-3xl font-semibold tracking-tight">Refund and Cancellation Policy</h1>
      <div className="prose mt-6 max-w-3xl">
        <p>
          Paid subjective tests are digital products. After a successful payment,
          the buyer gets 30 days of access to that test.
        </p>
        <h3>Refund window</h3>
        <p>
          A refund can be requested within 24 hours of payment if the student has
          not submitted any answer for that test. Write to {siteConfig.contact.email}{' '}
          or call {siteConfig.contact.phone} with the payment email and order id.
        </p>
        <h3>When a refund is not available</h3>
        <p>
          Refunds are not available after an answer is submitted, after the 24-hour
          window, or after access has been used to view the paid questions.
        </p>
        <h3>Failed or duplicate payments</h3>
        <p>
          If money is deducted and the test does not unlock, contact us. After
          Cashfree confirms the payment, we will unlock the test or refund the
          amount.
        </p>
        <h3>Cancellation</h3>
        <p>
          A checkout that is closed before payment is cancelled automatically.
          No charge is kept for an unpaid order.
        </p>
      </div>
    </section>
  );
}
