import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { tre4Tests } from '@/content/exams/tre4/tests';
import { tre4TopicGroups } from '@/content/exams/tre4/topics';
import { getPublishedDbTests, getPublishedPaidPapers } from '@/lib/test-provider';
import { PAPER_LEVEL_LABELS, PAPER_LEVELS, type PaperLevel } from '@/content/exams/tre4/paper';
import { tre4SubjectsByCategory } from '@/content/exams/tre4/subjects';
import { seriesPaperName, withSeriesNumbersByLevel } from '@/lib/paid/paper-series';
import { RecentAttempts } from '@/components/RecentAttempts';
import { Tre4ClassLanding } from '@/components/tre4/Tre4ClassLanding';
import { Tre4ClassLandingClient } from '@/components/tre4/Tre4ClassLandingClient';
import { CandidateReach, candidateReachJsonLd } from '@/components/tre4/CandidateReach';

// ISR: revalidate every 60 s. Data-level cache in getPublishedDbTests
// is also tagged 'published-tests' and invalidated immediately on publish/archive.
export const revalidate = 60;

export const metadata: Metadata = {
  title: 'BPSC TRE 4 Mock Test — Class-wise Full Papers',
  description:
    'BPSC TRE 4 mock test for Bihar teacher exam. Choose Class 1–5, 6–8, 9–10 or 11–12. Full papers are 150 questions, 150 marks, 150 minutes.',
  alternates: { canonical: '/tre4' },
};

export default async function TRE4Page() {
  // Gather all published tests (static + DB), newest first
  type TestCard = {
    id: string; slug: string; date: string; title: string; titleHi: string;
    subject: string; totalQuestions: number; durationMinutes: number; difficulty: string;
  };

  let dbTests: TestCard[] = [];
  let paidPapers: Awaited<ReturnType<typeof getPublishedPaidPapers>> = [];
  try {
    dbTests = await getPublishedDbTests({ exam: 'BPSC TRE 4' });
    paidPapers = await getPublishedPaidPapers({ exam: 'BPSC TRE 4' });
  } catch { /* DB unavailable — graceful degradation */ }

  const staticCards: TestCard[] = tre4Tests.map((t) => ({
    id: t.id, slug: t.slug, date: t.date, title: t.title, titleHi: t.titleHi,
    subject: t.subject, totalQuestions: t.config.totalQuestions, durationMinutes: t.config.durationMinutes, difficulty: t.difficulty,
  }));

  const allBySlug = new Map<string, TestCard>();
  for (const t of staticCards) allBySlug.set(t.slug, t);
  for (const t of dbTests) allBySlug.set(t.slug, t);
  const allSorted = [...allBySlug.values()].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const latestTest = allSorted[0] ?? null;
  const recentTests = allSorted.slice(0, 5);
  const numberedPaidPapers = PAPER_LEVELS.flatMap((level) =>
    [...new Set(paidPapers.filter((paper) => paper.paperLevel === level).map((paper) => paper.subject))].flatMap((subject) =>
      withSeriesNumbersByLevel(
        paidPapers.filter((paper) => paper.paperLevel === level && paper.subject === subject),
      ),
    ),
  );
  const leftoverPaidPapers = withSeriesNumbersByLevel(
    paidPapers.filter((paper) => !(PAPER_LEVELS as readonly string[]).includes(paper.paperLevel ?? '')),
  );
  const paidPaperCards = [...numberedPaidPapers, ...leftoverPaidPapers];

  const landingPapers = paidPapers.map((paper) => ({
    slug: paper.slug,
    subject: paper.subject,
    paperLevel: paper.paperLevel,
    paperFormat: paper.paperFormat,
    totalQuestions: paper.totalQuestions,
    durationMinutes: paper.durationMinutes,
    topic: paper.topic,
    publishedAt: paper.publishedAt,
  }));

  return (
    <div className="min-h-screen bg-exam-bg">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(candidateReachJsonLd()) }}
      />
      <Suspense fallback={<Tre4ClassLanding papers={landingPapers} />}>
        <Tre4ClassLandingClient papers={landingPapers} />
      </Suspense>

      <div className="container py-10 md:py-14 space-y-12">

        {/* Today's test card */}
        {latestTest && (
          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-4">New free test · नया फ्री टेस्ट</h2>
            <div className="card p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="h-16 w-16 shrink-0 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-2xl">
                📜
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap gap-2 mb-1">
                  <span className="text-xs font-bold text-brand-700 bg-brand-50 px-2 py-0.5 rounded-full">{latestTest.subject}</span>
                  <span className="text-xs font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded-full">{latestTest.difficulty}</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">{latestTest.title}</h3>
                <p className="text-sm text-slate-500 mt-0.5">{latestTest.titleHi} · {latestTest.totalQuestions} प्रश्न · {latestTest.durationMinutes} मिनट</p>
              </div>
              <Link href={`/tre4/${latestTest.slug}/instructions`} className="btn-primary whitespace-nowrap">
                टेस्ट शुरू करें
              </Link>
            </div>
          </section>
        )}

        {paidPapers.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-slate-900">Paid full papers · पेड पूरे पेपर</h2>
              <Link href="/paid" className="text-sm text-brand-600 hover:text-brand-800 font-semibold">All paid papers</Link>
            </div>
            <div className="flex flex-col gap-3">
              {paidPaperCards.map((test) => {
                const level = (PAPER_LEVELS as readonly string[]).includes(test.paperLevel ?? '')
                  ? PAPER_LEVEL_LABELS[test.paperLevel as PaperLevel]
                  : null;
                const subjectInfo = tre4SubjectsByCategory[test.subject];
                const name = seriesPaperName({
                  seriesNumber: test.seriesNumber,
                  levelEn: level?.en,
                  levelHi: level?.hi,
                  subjectEn: subjectInfo?.label ?? test.subject,
                  subjectHi: subjectInfo?.labelHi ?? test.subject,
                });
                return (
                <Link key={test.id} href={`/paid/paper/${test.slug}`} className="card-hover p-4 flex items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-slate-800 truncate">{name.en}</div>
                    <div className="text-xs text-slate-500 truncate">{name.hi}</div>
                    <div className="text-xs text-slate-500">
                      {test.totalQuestions} प्रश्न · {test.durationMinutes} मिनट · ₹{(test.pricePaise / 100).toFixed(0)}
                    </div>
                  </div>
                  <span className="btn-secondary text-xs py-1.5 px-3 whitespace-nowrap">खोलें</span>
                </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Subjects */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-slate-900">Topic practice · टॉपिक प्रैक्टिस</h2>
            <Link href="/tre4/topics" className="text-sm text-brand-600 hover:text-brand-800 font-semibold">सभी देखें</Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {tre4TopicGroups.map((group) => (
              <Link
                href={`/tre4/topics?category=${group.id}`}
                key={group.id}
                className="card-hover p-4 text-center"
              >
                <div className={`mx-auto h-12 w-12 rounded-2xl bg-gradient-to-br ${group.color} flex items-center justify-center text-white font-bold text-lg mb-3`}>
                  {group.label[0]}
                </div>
                <div className="font-semibold text-slate-800 text-sm">{group.label}</div>
                <div className="text-xs text-slate-500 mt-0.5">{group.labelHi}</div>
              </Link>
            ))}
          </div>
        </section>

        {/* Daily test list preview */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-slate-900">Recent free tests · हाल के फ्री टेस्ट</h2>
            <Link href="/tre4/daily" className="text-sm text-brand-600 hover:text-brand-800 font-semibold">सभी टेस्ट</Link>
          </div>
          <div className="flex flex-col gap-3">
            {recentTests.map((test) => (
              <div key={test.id} className="card-hover p-4 flex items-center gap-4">
                <div className="text-xs text-slate-400 shrink-0 w-20">
                  {new Date(test.date).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' })}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-slate-800 truncate">{test.titleHi || test.title}</div>
                  <div className="text-xs text-slate-500">{test.totalQuestions} प्रश्न · {test.durationMinutes} मिनट</div>
                </div>
                <Link href={`/tre4/${test.slug}/instructions`} className="btn-secondary text-xs py-1.5 px-3 whitespace-nowrap">
                  शुरू करें
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section>
          <h2 className="text-xl font-bold text-slate-900 mb-4">यहाँ प्रैक्टिस क्यों करें?</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { icon: '🌐', title: 'हिंदी + English', desc: 'टेस्ट के दौरान भाषा बदल सकते हो, जवाब और टाइमर नहीं रुकते।' },
              { icon: '⏱', title: 'असली परीक्षा टाइमर', desc: 'पेज रिफ्रेश होने पर भी टाइमर चलता रहता है।' },
              { icon: '📊', title: 'पूरा रिजल्ट', desc: 'स्कोर, सटीकता और टॉपिक के हिसाब से विश्लेषण।' },
              { icon: '🔄', title: 'गलत जवाब रिवीजन', desc: 'गलतियों को व्याख्या के साथ दोबारा देख सकते हो।' },
              { icon: '🗂', title: 'टॉपिक विश्लेषण', desc: 'हर टेस्ट के बाद पता चलता है कि किस विषय पर और मेहनत चाहिए।' },
              { icon: '📱', title: 'मोबाइल पर आसान', desc: 'किसी भी स्क्रीन पर पूरा टेस्ट दे सकते हो।' },
            ].map((f) => (
              <div key={f.title} className="card p-5">
                <div className="text-2xl mb-2">{f.icon}</div>
                <div className="font-semibold text-slate-900">{f.title}</div>
                <p className="text-sm text-slate-500 mt-1 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Recent attempts — client component, only renders if identity exists */}
        <RecentAttempts />

        {/* My Performance CTA */}
        <section>
          <div className="card p-6 bg-gradient-to-r from-brand-50 to-purple-50 border-brand-100">
            <h2 className="text-lg font-bold text-slate-900">मेरा प्रदर्शन</h2>
            <p className="text-sm text-slate-500 mt-1">अपने अटेम्प्ट देखें और रिवीजन लिस्ट संभालें।</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/tre4/history" className="btn-secondary text-sm">अटेम्प्ट हिस्ट्री</Link>
              <Link href="/tre4/revision" className="btn-secondary text-sm">रिवीजन लिस्ट</Link>
            </div>
          </div>
        </section>
      </div>
      <CandidateReach />
    </div>
  );
}
