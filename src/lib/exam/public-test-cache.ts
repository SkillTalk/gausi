import type { PublicExamTest } from '@/lib/exam/public-test';

const CACHE_PREFIX = 'gausi-public-test:';
const CACHE_TTL_MS = 10 * 60 * 1000;

type CachedPublicTest = {
  at: number;
  test: PublicExamTest;
};

export function readCachedPublicTest(slug: string): PublicExamTest | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(CACHE_PREFIX + slug);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedPublicTest;
    if (!parsed?.test || Date.now() - parsed.at > CACHE_TTL_MS) return null;
    return parsed.test;
  } catch {
    return null;
  }
}

export function writeCachedPublicTest(slug: string, test: PublicExamTest): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: CachedPublicTest = { at: Date.now(), test };
    window.sessionStorage.setItem(CACHE_PREFIX + slug, JSON.stringify(payload));
  } catch {
    // Storage can be full or blocked; the exam still loads from the network.
  }
}

export function prefetchPublicTest(slug: string): void {
  if (typeof window === 'undefined') return;
  if (readCachedPublicTest(slug)) return;

  void fetch(`/api/tests/${slug}`)
    .then(async (response) => {
      if (!response.ok) return;
      const data = (await response.json()) as { test?: PublicExamTest | null };
      if (data.test) writeCachedPublicTest(slug, data.test);
    })
    .catch(() => {
      // Prefetch is best-effort. The exam page will fetch again if needed.
    });
}
