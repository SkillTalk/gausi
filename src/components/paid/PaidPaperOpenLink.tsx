'use client';

import Link from 'next/link';
import type { Route } from 'next';
import type { ReactNode } from 'react';
import { prefetchPaperAccess } from '@/lib/paid/paper-access-cache';

export function PaidPaperOpenLink({
  slug,
  href,
  className,
  children,
}: {
  slug: string;
  href: Route;
  className?: string;
  children: ReactNode;
}) {
  const warm = () => prefetchPaperAccess(slug);

  return (
    <Link
      href={href}
      className={className}
      onPointerEnter={warm}
      onFocus={warm}
      onTouchStart={warm}
    >
      {children}
    </Link>
  );
}
