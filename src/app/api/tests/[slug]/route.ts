/**
 * GET /api/tests/[slug]
 *
 * Public endpoint: look up a test by slug.
 * Returns the public paper (stems and options only) for use by client pages.
 * The answer key is omitted until the student submits.
 *
 * Static tests are always returned (no DB needed).
 * DB tests: only PUBLISHED tests are returned; others yield 404.
 */
export const runtime = 'nodejs';
// Do NOT force-dynamic — we set explicit Cache-Control headers below.
// Static tests never change; DB tests are soft-cached for 60 s.

import { NextRequest, NextResponse } from 'next/server';
import { getTestBySlug } from '@/lib/test-provider';
import { toPublicExamTest } from '@/lib/exam/public-test';
import { tre4TestsBySlug } from '@/content/exams/tre4/tests';
import { getPublishedGeneratedAccessMeta, requireGeneratedPaperAccess } from '@/lib/paid/generated-access';

type Params = { params: Promise<{ slug: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  const { slug } = await params;

  try {
    const isStatic = slug in tre4TestsBySlug;
    let isPaidPaper = false;
    if (!isStatic) {
      const meta = await getPublishedGeneratedAccessMeta({ slug });
      isPaidPaper = Boolean(meta?.isPaid);
      if (meta?.isPaid) {
        const denied = await requireGeneratedPaperAccess(req, meta);
        if (denied) return denied;
      }
    }

    const test = await getTestBySlug(slug);
    if (!test) {
      return NextResponse.json({ test: null }, { status: 404 });
    }

    // Static tests never change — cache aggressively at CDN + browser.
    // Paid papers must never be cached publicly.
    const cacheHeader = isStatic
      ? 'public, max-age=3600, stale-while-revalidate=86400'
      : isPaidPaper
        ? 'private, no-store'
        : 'public, s-maxage=60, stale-while-revalidate=30';

    return NextResponse.json({ test: toPublicExamTest(test) }, {
      headers: { 'Cache-Control': cacheHeader },
    });
  } catch (err) {
    console.error(`[GET /api/tests/${slug}]`, err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Failed to load test.' }, { status: 500 });
  }
}
