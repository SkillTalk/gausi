import type { Metadata } from 'next';
import Link from 'next/link';
import { siteConfig } from '@/content/site';
import { CinematicPage } from '@/components/home/CinematicPage';
import styles from '@/components/home/cinematic-home-demo.module.css';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'About GAUSI — BPSC TRE 4 Practice',
  description:
    'GAUSI is a BPSC TRE 4 practice platform for Bihar teacher candidates. Free daily tests and paid full papers in Hindi and English.',
  path: '/about',
});

export default function AboutPage() {
  return (
    <CinematicPage
      kicker="GAUSI · BPSC TRE 4"
      title="About GAUSI"
      subtitle="बिहार के TRE 4 कैंडिडेट के लिए प्रैक्टिस प्लेटफॉर्म।"
      lead={`${siteConfig.name} (${siteConfig.fullForm}) helps Bihar BPSC TRE 4 candidates practise the official paper pattern.`}
    >
      <div className={`${styles.prosePanel} prose`}>
        <p>
          {siteConfig.name} ({siteConfig.fullForm}) helps Bihar BPSC TRE 4 candidates
          practise the official paper pattern: 150 questions, 150 marks, 150 minutes.
        </p>
        <h3>What we offer</h3>
        <p>
          Free daily and topic-wise MCQ practice stays free. Paid papers are full
          TRE 4 tests, class-wise and subject-wise. After payment, a student gets
          30 days of access to that paper.
        </p>
        <p>
          Class 1–5 papers cover Language and General Studies. Class 6–12 papers
          cover Language, General Studies, and the chosen subject. Questions are
          available in Hindi and English.
        </p>
        <p>
          GAUSI बिहार के BPSC TRE 4 कैंडिडेट के लिए मॉक टेस्ट प्लेटफॉर्म है।
          फ्री प्रैक्टिस खुली रहती है। पूरे पेपर 150 प्रश्न, 150 अंक और 150 मिनट के हैं।
        </p>
        <h3>Start practising</h3>
        <p>
          <Link href="/tre4">Choose your TRE 4 class</Link>
          {' · '}
          <Link href="/paid">See paid full papers</Link>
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
    </CinematicPage>
  );
}
