'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Route } from 'next';
import { siteConfig } from '@/content/site';

type Step = {
  id: string;
  label: string;
  title: string;
  detail: string;
  scene: 'test' | 'topics' | 'result' | 'revise' | 'ready';
};

const STEPS: Step[] = [
  {
    id: '01',
    label: 'Daily test',
    title: 'Aaj ka timed test shuru karo',
    detail: '25 questions, real exam timer, Hindi aur English dono mein.',
    scene: 'test',
  },
  {
    id: '02',
    label: 'Topics',
    title: 'Weak topic pakdo aur practice karo',
    detail: 'History, Science, CS, Hindi — jis subject mein kami ho, wahi se padho.',
    scene: 'topics',
  },
  {
    id: '03',
    label: 'Result',
    title: 'Score ke saath galtiyan dekho',
    detail: 'Har test ke baad accuracy, topic gaps, aur sahi explanation milti hai.',
    scene: 'result',
  },
  {
    id: '04',
    label: 'Revision',
    title: 'Galat sawal save karke revise karo',
    detail: 'Jo question galat hua, woh revision list mein aa jata hai.',
    scene: 'revise',
  },
  {
    id: '05',
    label: 'Exam path',
    title: 'Roz yahi cycle, exam tak',
    detail: 'Daily test, analysis, revision. Yeh sequence preparation ko organised rakhti hai.',
    scene: 'ready',
  },
];

const STEP_MS = 3800;

export function ExamRoadmapHero({ startHref }: { startHref: Route }) {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduceMotion(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!playing || reduceMotion) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % STEPS.length);
    }, STEP_MS);
    return () => window.clearInterval(timer);
  }, [playing, reduceMotion]);

  const step = STEPS[active];
  const progress = useMemo(() => ((active + 1) / STEPS.length) * 100, [active]);

  return (
    <section className="relative overflow-hidden bg-[#070b1c] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(99,102,241,0.38),transparent_32%),radial-gradient(circle_at_88%_12%,rgba(34,211,238,0.18),transparent_28%),radial-gradient(circle_at_70%_88%,rgba(168,85,247,0.22),transparent_34%)]" aria-hidden />
      <div className="absolute inset-0 opacity-40 [background-image:linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)] [background-size:72px_72px]" aria-hidden />
      <div className="absolute -left-24 top-10 h-72 w-72 rotate-12 rounded-[40%] border border-white/10 bg-white/[0.04] blur-[1px]" aria-hidden />
      <div className="absolute -right-16 bottom-0 h-80 w-80 -rotate-12 rounded-[36%] border border-cyan-200/10 bg-cyan-200/[0.04]" aria-hidden />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" aria-hidden />

      <div className="container relative z-10 py-10 sm:py-14 lg:py-16">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-12">
          <div>
            <div className="mb-6 flex items-center gap-3">
              <div className="crystal-chip rounded-2xl p-1.5">
                <Image
                  src="/branding/gausi-icon-192.png"
                  alt="GAUSI"
                  width={56}
                  height={56}
                  sizes="56px"
                  className="h-11 w-11 rounded-xl"
                  priority
                />
              </div>
              <div>
                <p className="text-lg font-semibold tracking-tight">GAUSI</p>
                <p className="text-xs text-white/55">{siteConfig.fullForm}</p>
              </div>
            </div>

            <div className="crystal-chip mb-5 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-100">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_12px_rgba(103,232,249,0.9)]" />
              BPSC TRE 4 study roadmap
            </div>

            <h1 className="max-w-xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">
              Clear practice.
              <span className="mt-1 block bg-gradient-to-r from-white via-cyan-100 to-cyan-300 bg-clip-text text-transparent">
                Exam tak organised rasta.
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">
              Daily test, weak-topic practice, result analysis, revision — ek guided sequence jo har din padhai ko clear rakhta hai.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={startHref}
                className="btn bg-white px-7 py-3.5 text-base font-semibold text-slate-900 shadow-[0_12px_30px_rgba(255,255,255,0.16)] hover:bg-cyan-50"
              >
                Start Today&apos;s Test →
              </Link>
              <Link
                href="/tre4/topics"
                className="crystal-chip btn px-7 py-3.5 text-base text-white hover:bg-white/15"
              >
                Browse Topics
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap gap-2">
              {['25 min daily test', 'Hindi + English', 'Instant result'].map((item) => (
                <span key={item} className="crystal-chip rounded-full px-3 py-1.5 text-xs font-medium text-white/80">
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="crystal-panel crystal-shine rounded-[32px]">
            <div className="relative z-10 flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-cyan-300 opacity-70 animate-ping" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-cyan-300" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">GAUSI exam guide</p>
                  <p className="text-[11px] text-white/50">Live study sequence</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPlaying((value) => !value)}
                className="crystal-chip rounded-full px-3 py-1.5 text-xs font-semibold text-white/90 hover:bg-white/15"
              >
                {playing && !reduceMotion ? 'Pause' : 'Play'}
              </button>
            </div>

            <div className="relative z-10 h-[3px] bg-white/10">
              <div
                className="h-full bg-gradient-to-r from-cyan-200 via-white to-cyan-300 transition-[width] duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="relative z-10 p-4 sm:p-5">
              <ol className="relative mb-5 grid grid-cols-5 gap-1.5 sm:gap-2">
                <div className="pointer-events-none absolute left-[8%] right-[8%] top-[18px] hidden h-px bg-gradient-to-r from-white/10 via-cyan-200/40 to-white/10 sm:block" aria-hidden />
                {STEPS.map((item, index) => {
                  const done = index < active;
                  const current = index === active;
                  return (
                    <li key={item.id} className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setActive(index);
                          setPlaying(false);
                        }}
                        className={`w-full rounded-2xl px-1.5 py-2 text-center transition-all ${
                          current
                            ? 'bg-white text-slate-900 shadow-[0_10px_24px_rgba(255,255,255,0.18)]'
                            : done
                              ? 'crystal-chip text-cyan-50'
                              : 'bg-white/[0.04] text-white/65 hover:bg-white/10'
                        }`}
                      >
                        <span className="block text-[10px] font-semibold tracking-wide">{item.id}</span>
                        <span className="mt-0.5 block text-[10px] font-semibold leading-tight sm:text-xs">{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>

              <div className="relative overflow-hidden rounded-[24px] border border-white/20 bg-white/[0.06] p-4 sm:p-5">
                <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" aria-hidden />
                <div key={step.id} className="animate-fade-in">
                  <RoadmapScene scene={step.scene} playing={playing && !reduceMotion} />
                  <div className="relative z-10 mt-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-200">Step {step.id}</p>
                    <h2 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{step.title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-white/70">{step.detail}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function RoadmapScene({ scene, playing }: { scene: Step['scene']; playing: boolean }) {
  if (scene === 'test') {
    return (
      <div className="relative z-10 grid grid-cols-[1fr_auto] gap-3">
        <div className="rounded-2xl border border-white/40 bg-white/90 p-3 text-slate-800 shadow-[0_12px_30px_rgba(15,23,42,0.18)]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-700">Today&apos;s test</p>
          <p className="mt-1 text-sm font-semibold">History • 25 questions</p>
          <div className="mt-3 space-y-1.5">
            {['A', 'B', 'C'].map((option, index) => (
              <div
                key={option}
                className={`rounded-xl border px-2.5 py-1.5 text-xs ${
                  index === 1 ? 'border-brand-400 bg-brand-50' : 'border-slate-200 bg-white'
                }`}
              >
                Option {option}
              </div>
            ))}
          </div>
        </div>
        <div className={`crystal-chip flex h-[72px] w-[72px] items-center justify-center rounded-full text-sm font-semibold ${playing ? 'animate-pulse' : ''}`}>
          24:18
        </div>
      </div>
    );
  }

  if (scene === 'topics') {
    return (
      <div className="relative z-10 space-y-3">
        <div className="flex flex-wrap gap-2">
          {['History', 'Geography', 'Science', 'Hindi', 'English', 'CS'].map((topic, index) => (
            <span
              key={topic}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                index === 2
                  ? 'bg-white text-slate-900 shadow-[0_8px_20px_rgba(255,255,255,0.16)]'
                  : 'crystal-chip text-white/85'
              }`}
            >
              {topic}
            </span>
          ))}
        </div>
        <div className="crystal-chip rounded-2xl px-3 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-cyan-200">Focus now</p>
          <p className="mt-1 text-sm font-semibold">Science practice set</p>
          <p className="mt-1 text-xs text-white/65">Weak topic selected from the last result.</p>
        </div>
      </div>
    );
  }

  if (scene === 'result') {
    return (
      <div className="relative z-10 space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'Score', value: '18/25' },
            { label: 'Accuracy', value: '72%' },
            { label: 'Weak', value: 'Science' },
          ].map((item) => (
            <div key={item.label} className="crystal-chip rounded-2xl px-3 py-3 text-center">
              <p className="text-[10px] uppercase tracking-[0.16em] text-white/55">{item.label}</p>
              <p className="mt-1 text-lg font-semibold">{item.value}</p>
            </div>
          ))}
        </div>
        <div className="crystal-chip rounded-2xl px-3 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-cyan-200">Review</p>
          <p className="mt-1 text-sm">2 mistakes saved with explanation for revision.</p>
        </div>
      </div>
    );
  }

  if (scene === 'revise') {
    return (
      <div className="relative z-10 space-y-2">
        {['Indian National Movement', 'Photosynthesis', 'Pedagogy basics'].map((item) => (
          <div key={item} className="crystal-chip flex items-center justify-between rounded-2xl px-3 py-2.5 text-xs font-medium">
            <span>{item}</span>
            <span className="text-[10px] uppercase tracking-[0.16em] text-cyan-200">Saved</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="relative z-10 space-y-3">
      <div className="flex items-center gap-2">
        {STEPS.map((item, index) => (
          <div key={item.id} className="flex flex-1 items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[10px] font-semibold text-slate-900">
              {item.id}
            </div>
            {index < STEPS.length - 1 && <div className="h-px flex-1 bg-gradient-to-r from-white/80 to-cyan-200/40" />}
          </div>
        ))}
      </div>
      <div className="crystal-chip rounded-2xl px-3 py-3">
        <p className="text-sm font-semibold">Daily loop complete</p>
        <p className="mt-1 text-xs text-white/65">Kal phir se naya test, phir analysis aur revision.</p>
      </div>
    </div>
  );
}
