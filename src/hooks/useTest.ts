'use client';

import { useState, useEffect } from 'react';
import type { PublicExamTest } from '@/lib/exam/public-test';
import { readCachedPublicTest, writeCachedPublicTest } from '@/lib/exam/public-test-cache';

type UseTestResult = {
  test: PublicExamTest | null;
  loading: boolean;
};

/**
 * Load a paper for the exam UI.
 * Always fetches GET /api/tests/[slug], which omits the answer key.
 * A short session cache lets Start Test open immediately after instructions.
 */
export function useTest(testSlug: string): UseTestResult {
  const [test, setTest] = useState<PublicExamTest | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const cached = readCachedPublicTest(testSlug);
    if (cached) {
      setTest(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    fetch(`/api/tests/${testSlug}`)
      .then(async (r) => {
        if (r.status === 401 || r.status === 402) {
          window.location.href = `/paid/paper/${testSlug}`;
          return { test: null };
        }
        return r.json() as Promise<{ test?: PublicExamTest | null }>;
      })
      .then((d) => {
        if (!cancelled) {
          if (d.test) writeCachedPublicTest(testSlug, d.test);
          setTest(d.test ?? cached ?? null);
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
