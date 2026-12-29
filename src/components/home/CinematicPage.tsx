'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import styles from '@/components/home/cinematic-home-demo.module.css';

export function CinematicPage({
  kicker,
  title,
  subtitle,
  lead,
  backHref,
  backLabel,
  children,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  lead?: string;
  backHref?: string;
  backLabel?: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.pageInner}>
      {backHref ? (
        <Link href={backHref as Route} className={styles.cardMeta}>
          {backLabel ?? '← Back'}
        </Link>
      ) : null}
      <section className={styles.hero}>
        <div>
          {kicker ? <p className={styles.kicker}>{kicker}</p> : null}
          <h1 className={styles.title}>
            {title}
            {subtitle ? <span>{subtitle}</span> : null}
          </h1>
          {lead ? <p className={styles.lead}>{lead}</p> : null}
        </div>
      </section>
      {children}
    </div>
  );
}
