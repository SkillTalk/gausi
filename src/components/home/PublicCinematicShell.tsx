'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { CinematicStage } from '@/components/home/CinematicStage';

const EXAM_TEST_RE = /^\/tre4\/[^/]+\/test$/;

export function PublicCinematicShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (
    EXAM_TEST_RE.test(pathname) ||
    pathname.startsWith('/preview/cinematic') ||
    pathname.startsWith('/admin')
  ) {
    return children;
  }
  return <CinematicStage>{children}</CinematicStage>;
}
