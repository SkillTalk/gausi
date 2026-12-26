import type { Metadata } from 'next';
import { siteConfig } from '@/content/site';

export const metadata: Metadata = {
  title: 'Contact Us',
  description: `Contact ${siteConfig.name} for support, payments, and test access.`,
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  return (
    <section className="container pt-10 pb-16">
      <h1 className="text-3xl font-semibold tracking-tight">Contact Us</h1>
      <div className="prose mt-6 max-w-3xl">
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
    </section>
  );
}
