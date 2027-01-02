import type { Metadata } from 'next';
import { siteConfig } from '@/content/site';
import { CinematicPage } from '@/components/home/CinematicPage';
import styles from '@/components/home/cinematic-home-demo.module.css';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Contact Us',
  description: `Contact ${siteConfig.name} for support, payments, and test access.`,
  path: '/contact',
});

export default function ContactPage() {
  return (
    <CinematicPage
      kicker="Support · सहायता"
      title="Contact Us"
      subtitle="Test access, payment, refund, or account questions."
      lead={`For test access, payment, refund, or account questions, contact ${siteConfig.name}.`}
    >
      <div className={`${styles.prosePanel} prose`}>
        <p>
          For test access, payment, refund, or account questions, contact {siteConfig.name}.
        </p>
        <h3>Support</h3>
        <p>
          Email:{' '}
          <a href={`mailto:${siteConfig.contact.email}`}>{siteConfig.contact.email}</a>
          <br />
          Phone:{' '}
          <a href={`tel:+91${siteConfig.contact.phone}`}>{siteConfig.contact.phone}</a>
          <br />
          Location: {siteConfig.contact.location}
        </p>
        <p>We usually reply within 2 working days.</p>
      </div>
    </CinematicPage>
  );
}
