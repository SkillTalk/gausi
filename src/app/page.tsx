import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { tre4Tests } from '@/content/exams/tre4/tests';
import { tre4TopicGroups } from '@/content/exams/tre4/topics';
import { siteConfig } from '@/content/site';
import { MotionSection } from '@/components/MotionSection';
import { ExamRoadmapHero } from '@/components/ExamRoadmapHero';
import { getPublishedDbTests } from '@/lib/test-provider';

// ISR — same 60 s window as /tre4 and /tre4/daily
export const revalidate = 60;

export const metadata: Metadata = {
  title: 'GAUSI | Government Exam Preparation',
  description: siteConfig.description,
  alternates: { canonical: '/' },
};

export default async function HomePage() {
  // Merge static + DB published tests (newest first), same pattern as /tre4
  type TestCard = {
    id: string; slug: string; date: string; title: string; titleHi: string;
    subject: string; totalQuestions: number; durationMinutes: number; difficulty: string;
  };

  let dbTests: TestCard[] = [];
  try {
    dbTests = await getPublishedDbTests({ exam: 'BPSC TRE 4' });
  } catch { /* DB unavailable — degrade gracefully */ }

  const staticCards: TestCard[] = tre4Tests.map((t) => ({
    id: t.id, slug: t.slug, date: t.date, title: t.title, titleHi: t.titleHi,
    subject: t.subject, totalQuestions: t.config.totalQuestions,
    durationMinutes: t.config.durationMinutes, difficulty: t.difficulty,
  }));

  const allBySlug = new Map<string, TestCard>();
  for (const t of staticCards) allBySlug.set(t.slug, t);
  for (const t of dbTests) allBySlug.set(t.slug, t);
  const allSorted = [...allBySlug.values()].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  const latestTest = allSorted[0] ?? null;
  const recentTests = allSorted.slice(0, 5);

  return (
    <div className="home-surface overflow-x-hidden">
      <ExamRoadmapHero
        startHref={
          (latestTest
            ? `/tre4/${latestTest.slug}/instructions`
            : '/tre4/daily') as Route
        }
      />

      {/* ─── Today's test ──────────────────────────────────────────────────── */}
      {latestTest && (
        <section className="container py-12">
          <MotionSection>
            <h2 className="text-2xl font-bold text-slate-900 mb-5">Today&apos;s Test</h2>
            <div className="home-card-hover p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div className="h-16 w-16 shrink-0 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-3xl shadow-card">
                📜
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap gap-2 mb-1">
                  <span className="text-xs font-bold text-brand-700 bg-brand-50 px-2 py-0.5 rounded-full">{latestTest.subject}</span>
                  <span className="text-xs font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded-full">{latestTest.difficulty}</span>
                  <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">{latestTest.date}</span>
                </div>
                <h3 className="text-xl font-extrabold text-slate-900">{latestTest.title}</h3>
                <p className="text-slate-500 mt-0.5">{latestTest.titleHi}</p>
                <div className="flex gap-3 mt-2 text-sm text-slate-500">
                  <span>📝 {latestTest.totalQuestions} Questions</span>
                  <span>⏱ {latestTest.durationMinutes} Minutes</span>
                  <span>🌐 Hindi & English</span>
                </div>
              </div>
              <Link href={`/tre4/${latestTest.slug}/instructions`} className="btn-primary text-base px-7 py-3 whitespace-nowrap shadow-card">
                Start Test →
              </Link>
            </div>
          </MotionSection>
        </section>
      )}

      {/* ─── Subject cards ──────────────────────────────────────────────────── */}
      <section className="home-section-alt py-14">
        <div className="container">
          <MotionSection>
            {/* Two navigation options side by side */}
            <div className="flex flex-col sm:flex-row gap-3 mb-8">
              <Link
                href="/tre4/topics"
                className="home-card-hover flex-1 flex items-center gap-3 border-2 border-brand-200 hover:border-brand-400 px-5 py-4 group"
              >
                <span className="text-2xl">📚</span>
                <div>
                  <p className="font-bold text-slate-800 group-hover:text-brand-700">Topic-wise Practice</p>
                  <p className="text-xs text-slate-500">History, Geography, Science & more</p>
                </div>
              </Link>
              <Link
                href="/tre4/subjects"
                className="home-card-hover flex-1 flex items-center gap-3 border-2 border-purple-200 hover:border-purple-400 px-5 py-4 group"
              >
                <span className="text-2xl">🗂️</span>
                <div>
                  <p className="font-bold text-slate-800 group-hover:text-purple-700">Subject-wise Tests</p>
                  <p className="text-xs text-slate-500">Music, English, CS, Hindi & more</p>
                </div>
              </Link>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Topic-wise Practice</h2>
            <p className="text-slate-500 mb-8">Choose your subject and practise at your own pace.</p>
          </MotionSection>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {tre4TopicGroups.map((group, i) => (
              <MotionSection key={group.id} delay={i * 0.05}>
                <Link href={`/tre4/topics?category=${group.id}`} className="home-card-hover p-5 flex flex-col items-center text-center h-full">
                  <div
                    className={`h-14 w-14 rounded-2xl bg-gradient-to-br ${group.color} flex items-center justify-center text-white font-extrabold text-xl shadow-card mb-3`}
                  >
                    {group.label[0]}
                  </div>
                  <div className="font-bold text-slate-800">{group.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{group.labelHi}</div>
                </Link>
              </MotionSection>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Daily tests list preview ────────────────────────────────────────── */}
      <section className="container py-14">
        <MotionSection>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-slate-900">Previous Tests</h2>
            <Link href="/tre4/daily" className="text-sm font-semibold text-brand-600 hover:text-brand-800">
              All Tests →
            </Link>
          </div>
        </MotionSection>

        <div className="flex flex-col gap-3">
          {recentTests.map((test, i) => (
              <MotionSection key={test.id} delay={i * 0.07}>
                <div className="home-card-hover p-4 flex items-center gap-4">
                  <div className="text-xs text-slate-400 shrink-0 w-20">
                    {new Date(test.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-slate-800 truncate">{test.title}</div>
                    <div className="text-xs text-slate-500">{test.totalQuestions}Q • {test.durationMinutes} min • {test.difficulty}</div>
                  </div>
                  <Link href={`/tre4/${test.slug}/instructions`} className="btn-secondary text-xs py-1.5 px-3 whitespace-nowrap shrink-0">
                    Start
                  </Link>
                </div>
              </MotionSection>
            ))}
        </div>
      </section>

      {/* ─── Journey ─────────────────────────────────────────────────────────── */}
      <section className="home-section-alt py-14">
        <div className="container">
          <MotionSection>
            <h2 className="text-2xl font-bold text-slate-900 text-center mb-10">Your Learning Journey</h2>
          </MotionSection>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 relative">
            {[
              { icon: '📝', step: '1', title: 'Practice', desc: 'Take daily & topic tests' },
              { icon: '📊', step: '2', title: 'Analyse', desc: 'Review score & topic gaps' },
              { icon: '🔄', step: '3', title: 'Revise', desc: 'Save & revisit weak areas' },
              { icon: '🏆', step: '4', title: 'Improve', desc: 'Track progress over time' },
            ].map((item, i) => (
              <MotionSection key={item.step} delay={i * 0.1}>
                <div className="home-card p-5 text-center">
                  <div className="text-3xl mb-2">{item.icon}</div>
                  <div className="h-7 w-7 bg-brand-600 text-white rounded-full text-xs font-bold flex items-center justify-center mx-auto mb-2">
                    {item.step}
                  </div>
                  <div className="font-bold text-slate-900">{item.title}</div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{item.desc}</p>
                </div>
              </MotionSection>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Features ────────────────────────────────────────────────────────── */}
      <section className="container py-14">
        <MotionSection>
          <h2 className="text-2xl font-bold text-slate-900 mb-8 text-center">Why Practice Here?</h2>
        </MotionSection>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            { icon: '🌐', title: 'Hindi + English', desc: 'Every test is fully bilingual. Switch anytime without resetting your session.' },
            { icon: '⏱', title: 'Real Exam Timer', desc: 'Timer persists through page refresh — exactly like BPSC\'s actual CBT system.' },
            { icon: '📊', title: 'Detailed Results', desc: 'Score, accuracy, topic-wise breakdown and category analysis after every test.' },
            { icon: '🔄', title: 'Wrong Answer Revision', desc: 'Review every mistake with explanation. Save questions for later revision.' },
            { icon: '🗂', title: 'Topic Analysis', desc: 'Identify your weakest areas with clear performance breakdowns.' },
            { icon: '📱', title: 'Mobile Friendly', desc: 'Optimised for phones. Full exam experience on any screen size.' },
          ].map((f, i) => (
            <MotionSection key={f.title} delay={i * 0.06}>
              <div className="home-card-hover p-6">
                <div className="text-3xl mb-3">{f.icon}</div>
                <div className="font-bold text-slate-900 text-base">{f.title}</div>
                <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">{f.desc}</p>
              </div>
            </MotionSection>
          ))}
        </div>
      </section>

      {/* ─── CTA ──────────────────────────────────────────────────────────────── */}
      <section className="bg-gradient-to-r from-slate-800 to-brand-900 py-14 text-white text-center">
        <MotionSection>
          <h2 className="text-3xl font-extrabold mb-3">Ready to Start?</h2>
          <p className="text-white/80 mb-8 max-w-md mx-auto">
            Take today&apos;s test right now — no login, no signup required.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {latestTest && (
              <Link href={`/tre4/${latestTest.slug}/instructions`} className="btn bg-white text-brand-700 hover:bg-brand-50 font-bold px-8 py-3 shadow-card-lg">
                Start Today&apos;s Test →
              </Link>
            )}
            <Link href="/tre4/topics" className="btn bg-white/15 text-white border border-white/30 hover:bg-white/25 px-8 py-3">
              Browse All Topics
            </Link>
          </div>
        </MotionSection>
      </section>
    </div>
  );
}
