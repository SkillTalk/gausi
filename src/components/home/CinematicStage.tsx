'use client';

import type { ReactNode } from 'react';
import { useTheme } from '@/components/theme/ThemeProvider';
import styles from './cinematic-home-demo.module.css';

export function CinematicStage({ children }: { children: ReactNode }) {
  const { theme } = useTheme();

  return (
    <div
      className={`${styles.stage} ${theme === 'light' ? styles.stageLight : ''}`}
      data-theme={theme}
    >
      <div className={`${styles.orb} ${styles.orbA}`} />
      <div className={`${styles.orb} ${styles.orbB}`} />
      <div className={`${styles.orb} ${styles.orbC}`} />
      <div className={styles.beam} />
      <div className={styles.grain} />
      <div className={styles.vignette} />
      <div className={styles.shell}>{children}</div>
    </div>
  );
}
