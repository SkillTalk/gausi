import type { Metadata } from 'next';
import { tre4TestsBySlug } from '@/content/exams/tre4/tests';
import { getTestMetaBySlug } from '@/lib/test-provider';
import { pageMetadata } from '@/lib/seo';

/**
 * Pure metadata builder — no JSX, safely importable in test environments.
 * Called by generateMetadata in the Server Component page wrapper.
 *
 * Static papers resolve from local content. Published DB papers use the lean
 * metadata query so Open Graph tags do not load every question.
 */
export async function buildInstructionsMetadata(testSlug: string): Promise<Metadata> {
  const staticTest = tre4TestsBySlug[testSlug];
  if (staticTest) {
    return instructionsMetadata({
      slug: testSlug,
      title: staticTest.title,
      subject: staticTest.subject,
      totalQuestions: staticTest.config.totalQuestions,
      durationMinutes: staticTest.config.durationMinutes,
      description: staticTest.description,
    });
  }

  let test;
  try {
    test = await getTestMetaBySlug(testSlug);
  } catch {
    return {};
  }

  if (!test) return {};

  return instructionsMetadata({
    slug: testSlug,
    title: test.title,
    subject: test.subject,
    totalQuestions: test.totalQuestions,
    durationMinutes: test.durationMinutes,
  });
}

function instructionsMetadata({
  slug,
  title,
  subject,
  totalQuestions,
  durationMinutes,
  description,
}: {
  slug: string;
  title: string;
  subject: string;
  totalQuestions: number;
  durationMinutes: number;
  description?: string;
}): Metadata {
  const canonicalPath = `/tre4/${slug}/instructions`;
  const resolvedDescription =
    description ??
    `Practice ${totalQuestions} BPSC TRE 4 ${subject} questions in Hindi and English. ${durationMinutes}-minute timed test with negative marking.`;

  return pageMetadata({
    title: `${title} — BPSC TRE 4 Practice Test`,
    description: resolvedDescription,
    path: canonicalPath,
  });
}
