'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import { useStudentAuth } from '@/components/auth/StudentAuthProvider';
import { CinematicPage } from '@/components/home/CinematicPage';
import { PaidPaperOpenLink } from '@/components/paid/PaidPaperOpenLink';
import styles from '@/components/home/cinematic-home-demo.module.css';

type MyPaper = {
  slug: string;
  titleEn: string;
  titleHi: string;
  kind: 'paper' | 'subjective';
  href: string;
  startHref: string;
  expiresAt: string;
  active: boolean;
};

export default function MyPapersPage() {
  const { user, ready } = useStudentAuth();
  const [papers, setPapers] = useState<MyPaper[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ready || !user) return;
    void (async () => {
      try {
        const res = await fetch('/api/paid/my-papers', { cache: 'no-store' });
        const data = (await res.json()) as { papers?: MyPaper[]; error?: string };
        if (!res.ok) {
          setError(data.error ?? 'खरीदे पेपर नहीं मिल सके।');
          return;
        }
        setPapers(data.papers ?? []);
      } catch {
        setError('खरीदे पेपर नहीं मिल सके।');
      }
    })();
  }, [ready, user]);

  return (
    <CinematicPage
      kicker="Account · खाता"
      title="My Papers"
      subtitle="आपके खरीदे हुए पेपर"
      lead="यहाँ वे टेस्ट सीरीज दिखेंगी जो आपने खरीदी हैं। एक्सेस खत्म होने के बाद पेपर दोबारा खरीदना होगा।"
    >
      {!ready ? (
        <p className={styles.lead} role="status">खाता जाँच रहे हैं…</p>
      ) : !user ? (
        <div className={styles.panel}>
          <p className={styles.lead}>खरीदे पेपर देखने के लिए साइन इन करें।</p>
          <Link href={'/login?next=/paid/mine' as Route} className={`${styles.primary} inline-flex mt-4`}>
            साइन इन करें
          </Link>
        </div>
      ) : error ? (
        <p className="mt-6 text-sm text-red-600">{error}</p>
      ) : papers === null ? (
        <p className={styles.lead} role="status">खरीदे पेपर लोड हो रहे हैं…</p>
      ) : papers.length === 0 ? (
        <div className={styles.panel}>
          <p className={styles.lead}>आपने अभी कोई पेपर नहीं खरीदा है।</p>
          <Link href={'/paid' as Route} className={`${styles.primary} inline-flex mt-4`}>
            पेड पेपर देखें
          </Link>
        </div>
      ) : (
        <div className={styles.list}>
          {papers.map((paper) => (
            <div key={`${paper.kind}-${paper.slug}`} className={`${styles.card} ${styles.rowCard}`}>
              <p className={styles.kicker}>{paper.active ? 'एक्सेस चालू' : 'एक्सेस खत्म'}</p>
              <h2 className={styles.cardLabel}>{paper.titleEn}</h2>
              <p className={styles.cardMeta}>{paper.titleHi}</p>
              <p className={styles.cardFoot}>
                {paper.active ? 'एक्सेस' : 'खत्म'} {new Date(paper.expiresAt).toLocaleString('hi-IN')} तक
              </p>
              {paper.active ? (
                paper.kind === 'paper' ? (
                  <PaidPaperOpenLink
                    slug={paper.slug}
                    href={paper.startHref as Route}
                    className={`${styles.primary} inline-flex mt-4`}
                  >
                    पेपर शुरू करें
                  </PaidPaperOpenLink>
                ) : (
                  <Link href={paper.startHref as Route} className={`${styles.primary} inline-flex mt-4`}>
                    टेस्ट खोलें
                  </Link>
                )
              ) : (
                <Link href={paper.href as Route} className={`${styles.primary} inline-flex mt-4`}>
                  दोबारा खरीदें
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </CinematicPage>
  );
}
