import { Metadata } from 'next';
import { siteConfig } from '@/content/site';
import { CinematicPage } from '@/components/home/CinematicPage';
import styles from '@/components/home/cinematic-home-demo.module.css';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Privacy Policy',
  description: 'GAUSI privacy policy — Government Aspirants\' Unified Study Institute.',
  path: '/privacy',
});

export default function PrivacyPage() {
  return (
    <CinematicPage
      kicker="Legal · नीति"
      title="Privacy Policy"
      subtitle="What GAUSI collects and how it is used."
    >
      <div className={`${styles.prosePanel} prose`}>
        <p>
          We value your privacy. This policy explains what {siteConfig.name} collects
          and how it is used.
        </p>
        <h3>Information we collect</h3>
        <p>
          For free practice history we store the email address you enter and the
          test attempts linked to that email. For paid tests we also store a
          verified email login, phone number used at checkout, payment order
          status, purchase access, typed answers, and evaluation feedback.
        </p>
        <h3>Payments</h3>
        <p>
          Card, UPI, and net-banking details are processed by Cashfree. We do not
          store full card numbers or UPI PINs. We keep the order id, amount, and
          payment status so we can unlock the purchased test.
        </p>
        <h3>Data usage</h3>
        <p>
          We use your information to provide tests, unlock paid access, evaluate
          answers, send a purchase confirmation email, respond to support
          requests, and meet legal requirements. We do not sell your data.
        </p>
        <h3>Analytics</h3>
        <p>Basic anonymous analytics may be used to improve the website.</p>
        <h3>Contact</h3>
        <p>
          For privacy questions, contact {siteConfig.contact.email} or{' '}
          {siteConfig.contact.phone}.
        </p>
      </div>
    </CinematicPage>
  );
}
