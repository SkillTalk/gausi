import { Metadata } from 'next';
import { siteConfig } from '@/content/site';
import { CinematicPage } from '@/components/home/CinematicPage';
import styles from '@/components/home/cinematic-home-demo.module.css';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Terms of Use',
  description: 'GAUSI terms of service — Government Aspirants\' Unified Study Institute.',
  path: '/terms',
});

export default function TermsPage() {
  return (
    <CinematicPage
      kicker="Legal · नियम"
      title="Terms of Use"
      subtitle="By using this website or buying a paid test, you agree to these terms."
    >
      <div className={`${styles.prosePanel} prose`}>
        <p>By using this website or buying a paid test, you agree to these terms.</p>
        <h3>Free practice</h3>
        <p>
          Daily and topic-wise MCQ practice is provided for exam preparation.
          Scores are educational and are not an official exam result.
        </p>
        <h3>Paid subjective tests</h3>
        <p>
          Paid tests are sold in Indian Rupees. After successful payment, access
          lasts 30 days and allows repeated attempts of that test during the
          access period. Questions stay locked until payment is confirmed.
        </p>
        <h3>Accounts</h3>
        <p>
          Paid checkout requires email verification with a one-time code. You
          are responsible for keeping access to that email.
        </p>
        <h3>Evaluation</h3>
        <p>
          Submitted answers may receive AI feedback and admin review. Feedback
          is for learning support and is not an official board evaluation.
        </p>
        <h3>Refunds</h3>
        <p>
          Refunds follow the <a href="/refund">Refund and Cancellation Policy</a>.
        </p>
        <h3>Liability</h3>
        <p>We are not liable for indirect or consequential damages arising from use of the website.</p>
        <h3>Contact</h3>
        <p>
          Questions: {siteConfig.contact.email} or {siteConfig.contact.phone}.
        </p>
      </div>
    </CinematicPage>
  );
}
