'use client';

import { useEffect, type ReactNode } from 'react';
import { useTheme } from '@/components/theme/ThemeProvider';
import styles from './cinematic-home-demo.module.css';

export function CinematicStage({ children }: { children: ReactNode }) {
  const { theme } = useTheme();

  useEffect(() => {
    const syncVisibility = () => {
      document.documentElement.classList.toggle('page-hidden', document.hidden);
    };
    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility);
      document.documentElement.classList.remove('page-hidden');
    };
  }, []);

  return (
    <div
      className={`cinematic-stage ${styles.stage} ${theme === 'light' ? styles.stageLight : ''}`}
      data-theme={theme}
    >
      <div className={`${styles.orb} ${styles.orbA}`} />
      <div className={`${styles.orb} ${styles.orbB}`} />
      <div className={`${styles.orb} ${styles.orbC}`} />
      <div className={`${styles.orb} ${styles.orbD}`} />
      <div className={styles.gridGlow} />
      <div className={styles.beam} />
      <div className={styles.beamAlt} />
      <div className={styles.grain} />
      <div className={styles.vignette} />
      <div className={styles.shell}>{children}</div>
    </div>
  );
}
