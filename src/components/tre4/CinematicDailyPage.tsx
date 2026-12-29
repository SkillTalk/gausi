'use client';

import Link from 'next/link';
import type { Route } from 'next';
import { CinematicStage } from '@/components/home/CinematicStage';
import { resetTiltCard, tiltCard } from '@/components/home/cinematic-tilt';
import styles from '@/components/home/cinematic-home-demo.module.css';

export type CinematicDailyTest = {
  id: string;
  slug: string;
  date: string;
  title: string;
  titleHi: string;
  subject: string;
  difficulty: string;
  totalQuestions: number;
  durationMinutes: number;
};

export function CinematicDailyPage({ tests }: { tests: CinematicDailyTest[] }) {
  return (
    <CinematicStage>
      <section className={styles.hero}>
        <div>
          <Link href="/tre4" className={styles.cardMeta}>← BPSC TRE 4</Link>
          <p className={styles.kicker}>Free practice · फ्री प्रैक्टिस</p>
          <h1 className={styles.title}>
            BPSC TRE 4 Free Practice Tests
            <span>रोज नया फ्री टेस्ट। सबसे नया सबसे ऊपर।</span>
          </h1>
          <p className={styles.lead}>
            New free test added every day. Newest first. रोज नया फ्री टेस्ट। सबसे नया सबसे ऊपर।
          </p>
        </div>
      </section>

      <div className={styles.list}>
        {tests.map((test) => {
          const dateDisplay = new Date(test.date).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          });
          return (
            <Link
              key={test.id}
              href={`/tre4/${test.slug}/instructions` as Route}
              className={`${styles.card} ${styles.rowCard}`}
              onPointerMove={tiltCard}
              onPointerLeave={resetTiltCard}
            >
              <div className={styles.rowTop}>
                <div>
                  <h2 className={styles.cardLabel}>{test.title}</h2>
                  <p className={styles.cardMeta}>{test.titleHi}</p>
                </div>
                <p className={styles.cardFoot}>{dateDisplay}</p>
              </div>
              <div className={styles.badges}>
                <span className={styles.badge}>{test.subject}</span>
                <span className={styles.badge}>{test.totalQuestions} Questions</span>
                <span className={styles.badge}>{test.durationMinutes} Minutes</span>
                <span className={styles.badge}>{test.difficulty}</span>
              </div>
              <p className={styles.cardFoot}>Start Test · टेस्ट शुरू करें</p>
            </Link>
          );
        })}
      </div>

      {tests.length === 0 && (
        <p className={styles.lead}>No tests available yet. Check back soon!</p>
      )}
    </CinematicStage>
  );
}
