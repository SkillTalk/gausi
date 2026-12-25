'use client';

import { useState, useEffect } from 'react';
import type { PublicExamTest } from '@/lib/exam/public-test';

type UseTestResult = {
  test: PublicExamTest | null;
  loading: boolean;
};

/**
 * Load a paper for the exam UI.
 * Always fetches GET /api/tests/[slug], which omits the answer key.
 */
export function useTest(testSlug: string): UseTestResult {
  const [test, setTest] = useState<PublicExamTest | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    fetch(`/api/tests/${testSlug}`)
      .then((r) => r.json() as Promise<{ test?: PublicExamTest | null }>)
      .then((d) => {
        if (!cancelled) {
          setTest(d.test ?? null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [testSlug]);

  return { test, loading };
}
