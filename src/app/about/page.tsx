import type { Metadata } from 'next';
import { siteConfig } from '@/content/site';

export const metadata: Metadata = {
  title: 'About Us',
  description: `About ${siteConfig.name} — ${siteConfig.fullForm}.`,
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <section className="container pt-10 pb-16">
      <h1 className="text-3xl font-semibold tracking-tight">About Us</h1>
      <div className="prose mt-6 max-w-3xl">
        <p>
          {siteConfig.name} ({siteConfig.fullForm}) is an India-based exam preparation
          platform. We publish free BPSC TRE 4 practice tests and paid subjective
          tests for students preparing for government exams.
        </p>
        <h3>What we offer</h3>
        <p>
          Free daily and topic-wise MCQ practice stays free. Paid tests are
          subjective papers. After payment, a student gets 30 days of access to
          that test, can submit typed answers, and receives AI feedback plus
          admin review.
        </p>
        <h3>Business details</h3>
        <p>
          Registered name: {siteConfig.fullForm} ({siteConfig.name})
          <br />
          Location: {siteConfig.contact.location}
          <br />
          Email: {siteConfig.contact.email}
          <br />
          Phone: {siteConfig.contact.phone}
        </p>
      </div>
    </section>
  );
}
