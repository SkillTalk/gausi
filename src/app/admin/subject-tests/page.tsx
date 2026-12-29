'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { tre4SubjectSeries } from '@/content/exams/tre4/subjects';
import { PAPER_LANGUAGES, PAPER_LEVELS, PAPER_LEVEL_LABELS, type PaperLanguage, type PaperLevel } from '@/content/exams/tre4/paper';
import type { GeneratedTest } from '@/types/generated-test';

const SUBJECT_CATEGORIES = new Set([...tre4SubjectSeries.map((s) => s.category), 'General Studies']);
const VALID_DIFFICULTIES = ['Beginner', 'Easy', 'Moderate', 'Hard', 'Very Hard', 'Mixed'] as const;
type Difficulty = typeof VALID_DIFFICULTIES[number];

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    DRAFT: 'bg-slate-100 text-slate-600',
    GENERATING: 'bg-amber-100 text-amber-700 animate-pulse',
    GENERATED: 'bg-green-100 text-green-700',
    VALIDATING: 'bg-purple-100 text-purple-700 animate-pulse',
    VALIDATION_FAILED: 'bg-red-100 text-red-700',
    READY: 'bg-blue-100 text-blue-700',
    SCHEDULED: 'bg-indigo-100 text-indigo-700',
    PUBLISHED: 'bg-brand-100 text-brand-700',
    ARCHIVED: 'bg-slate-100 text-slate-400',
  };
  return (
    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${styles[status] ?? 'bg-slate-100 text-slate-500'}`}>
      {status}
    </span>
  );
}

function formatDate(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

type TestFormat = 'FULL_PAPER' | 'CUSTOM_PRACTICE';

export default function AdminSubjectTestsPage() {
  const router = useRouter();

  // ─── Form state ────────────────────────────────────────────────────────────
  const [subject, setSubject] = useState(tre4SubjectSeries[0]?.category ?? '');
  const [difficulty, setDifficulty] = useState<Difficulty>('Beginner');
  const [testFormat, setTestFormat] = useState<TestFormat>('FULL_PAPER');
  const [paperLevel, setPaperLevel] = useState<PaperLevel>('CLASS_11_12');
  const [language, setLanguage] = useState<PaperLanguage>('Hindi');
  const [isPaid, setIsPaid] = useState(true);
  const [priceRupees, setPriceRupees] = useState(9);
  // CUSTOM_PRACTICE only — FULL_PAPER always uses 150Q / 150 min
  const [totalQuestions, setTotalQuestions] = useState(25);
  const [durationMinutes, setDurationMinutes] = useState(15);

  // Computed test number for this subject
  const [tests, setTests] = useState<GeneratedTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [genProgress, setGenProgress] = useState<string | null>(null);
  // PDF mode
  const [pdfMode, setPdfMode] = useState(false);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const loadTests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/tests');
      if (res.ok) {
        const data = await res.json() as { tests: GeneratedTest[] };
        // Filter to only subject-series categories
        setTests(data.tests.filter((t) => SUBJECT_CATEGORIES.has(t.category)));
      }
    } catch { /* silent */ }
    setLoading(false);
  }, []);

  useEffect(() => { void loadTests(); }, [loadTests]);

  // Auto-calculate next test number for selected subject.
  // Only count tests that represent a successfully generated attempt — exclude
  // DRAFT and GENERATING (which represent failed or in-progress generations that
  // never completed). This prevents stale/failed records from skipping numbers.
  const NUMBERING_STATUSES = new Set(['GENERATED', 'VALIDATING', 'VALIDATION_FAILED', 'READY', 'SCHEDULED', 'PUBLISHED']);
  const listingCategory = testFormat === 'FULL_PAPER' && paperLevel === 'CLASS_1_5' ? 'General Studies' : subject;
  const nextTestNumber = testFormat === 'FULL_PAPER'
    ? tests.filter((t) =>
        t.category === listingCategory &&
        t.paperLevel === paperLevel &&
        t.paperFormat === 'FULL_PAPER' &&
        NUMBERING_STATUSES.has(t.status),
      ).length + 1
    : tests.filter((t) => t.category === listingCategory && NUMBERING_STATUSES.has(t.status)).length + 1;
  const autoTopic = testFormat === 'FULL_PAPER'
    ? `${PAPER_LEVEL_LABELS[paperLevel].en}${paperLevel === 'CLASS_1_5' ? '' : ` ${subject}`} — ${language} — Paper ${nextTestNumber}`
    : `${subject} — Test ${nextTestNumber}`;

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (generating) return;
    setGenerating(true);
    setGenError(null);
    setGenProgress(null);

    try {
      const body: Record<string, unknown> = {
        exam: 'BPSC TRE 4',
        category: listingCategory,
        topic: autoTopic,
        difficulty,
        testFormat,
      };
      if (testFormat === 'FULL_PAPER') {
        body.paperLevel = paperLevel;
        body.language = language;
        body.isPaid = isPaid;
        body.priceRupees = priceRupees;
        body.accessDays = 30;
      }
      // CUSTOM_PRACTICE passes admin-chosen Q/duration; FULL_PAPER enforces 150/150 server-side
      if (testFormat === 'CUSTOM_PRACTICE') {
        body.totalQuestions = totalQuestions;
        body.durationMinutes = durationMinutes;
      }

      const readGenerateResponse = async (
        res: Response,
      ): Promise<{ doneTestId: string | null; continueTestId: string | null; lastTestId: string | null; completedQuestions: number | null; failed: boolean }> => {
        if (!res.ok || !res.body) {
          let errMsg = `Server error (HTTP ${res.status}).`;
          try {
            const d = await res.json() as { error?: string };
            if (d.error) errMsg = d.error;
          } catch { /* ignore */ }
          setGenError(errMsg);
          return { doneTestId: null, continueTestId: null, lastTestId: null, completedQuestions: null, failed: true };
        }

        const contentType = res.headers.get('Content-Type') ?? '';
        if (!(contentType.includes('ndjson') || contentType.includes('octet-stream'))) {
          const data = await res.json() as { testId?: string; error?: string };
          if (!data.testId) {
            setGenError(data.error ?? 'Generation failed. Please try again.');
            return { doneTestId: null, continueTestId: null, lastTestId: null, completedQuestions: null, failed: true };
          }
          return { doneTestId: data.testId, continueTestId: null, lastTestId: data.testId, completedQuestions: null, failed: false };
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let doneTestId: string | null = null;
        let continueTestId: string | null = null;
        let lastTestId: string | null = null;
        let completedQuestions: number | null = null;
        let failed = false;

        const handleMessage = (msg: Record<string, unknown>) => {
          if (typeof msg.testId === 'string' && msg.testId) {
            lastTestId = msg.testId;
          }
          if (typeof msg.sessionStartedAt === 'number') {
            sessionStartedAt = msg.sessionStartedAt;
          }
          if (msg.stage === 'starting') {
            setGenProgress(`Starting generation… (batch 0/${(msg.totalBatches as number) ?? 10})`);
          } else if (msg.stage === 'started') {
            const completed = (msg.totalQuestions as number) ?? 0;
            if (completed > 0) {
              setGenProgress(`Resuming — ${completed} questions already saved`);
            }
          } else if (msg.stage === 'batch_complete') {
            const b = msg.batch as number;
            const total = msg.totalBatches as number;
            setGenProgress(`Batch ${b}/${total} complete — ${msg.totalQuestions as number} questions generated`);
          } else if (msg.stage === 'continue') {
            continueTestId = msg.testId as string;
            completedQuestions = typeof msg.completedQuestions === 'number' ? msg.completedQuestions : completedQuestions;
            setGenProgress(
              `Saved ${msg.completedQuestions as number} questions. Continuing generation…`,
            );
          } else if (msg.stage === 'done') {
            doneTestId = msg.testId as string;
            setGenProgress(testFormat === 'FULL_PAPER' ? '✅ All 150 questions generated!' : '✅ Generation complete!');
          } else if (msg.stage === 'error') {
            failed = true;
            setGenError((msg.error as string | undefined) ?? 'Generation failed. Check Vercel logs.');
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              handleMessage(JSON.parse(trimmed) as Record<string, unknown>);
            } catch { /* malformed line — skip */ }
          }
        }

        return { doneTestId, continueTestId, lastTestId, completedQuestions, failed };
      };

      let resumeTestId: string | undefined;
      let sessionStartedAt: number | undefined;
      let doneTestId: string | null = null;
      let lastCompletedQuestions = -1;
      let busyRetries = 0;
      const maxSteps = testFormat === 'FULL_PAPER' ? 8 : 1;
      const maxBusyRetries = 80;

      for (let step = 0; step < maxSteps + maxBusyRetries; step++) {
        const requestBody = resumeTestId
          ? { ...body, testId: resumeTestId, sessionStartedAt }
          : body;
        let res: Response;
        try {
          res = await fetch('/api/admin/subject-tests/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody),
          });
        } catch {
          if (resumeTestId && step < maxSteps + maxBusyRetries - 1) {
            setGenProgress('Connection dropped. Continuing from the last saved batch…');
            continue;
          }
          setGenError('Request failed. Check your connection and try again.');
          return;
        }

        const result = await readGenerateResponse(res);
        if (result.lastTestId) resumeTestId = result.lastTestId;
        if (result.failed) return;
        if (result.doneTestId) {
          doneTestId = result.doneTestId;
          break;
        }
        if (result.continueTestId) {
          resumeTestId = result.continueTestId;
          const completed = result.completedQuestions ?? lastCompletedQuestions;
          if (completed <= lastCompletedQuestions) {
            busyRetries += 1;
            if (busyRetries > maxBusyRetries) {
              setGenError('Generation is still running. Please wait a minute and try again.');
              return;
            }
            setGenProgress(
              completed > 0
                ? `Saved ${completed} questions. Waiting for the current batch to finish…`
                : 'Generation is already running. Waiting to continue…',
            );
            await new Promise<void>((resolve) => setTimeout(resolve, 5000));
          } else {
            busyRetries = 0;
            lastCompletedQuestions = completed;
          }
          continue;
        }
        if (resumeTestId && step < maxSteps + maxBusyRetries - 1) {
          setGenProgress('Generation paused. Continuing from the last saved batch…');
          continue;
        }
        setGenError('Generation stopped before the paper was complete. Please try again.');
        return;
      }

      if (doneTestId) {
        await new Promise<void>((r) => setTimeout(r, 800));
        router.push(`/admin/tests/${doneTestId}`);
      } else if (testFormat === 'FULL_PAPER') {
        setGenError('Generation did not finish within 15 minutes. Please try again.');
      }
    } catch {
      setGenError('Request failed. Check your connection and try again.');
    } finally {
      setGenerating(false);
      setGenProgress(null);
    }
  }

  async function handleGenerateFromPdf(e: React.FormEvent) {
    e.preventDefault();
    if (generating || !pdfFile) return;
    setGenerating(true);
    setGenError(null);
    setGenProgress(null);
    try {
      const fd = new FormData();
      fd.append('pdf', pdfFile);
      fd.append('exam', 'BPSC TRE 4');
      fd.append('category', subject);
      fd.append('topic', autoTopic);
      fd.append('difficulty', difficulty);
      // PDF mode for subject-tests: use CUSTOM_PRACTICE sizing (25Q default for PDF)
      const pdfQ = testFormat === 'FULL_PAPER' ? 25 : totalQuestions;
      fd.append('totalQuestions', String(pdfQ));
      fd.append('durationMinutes', String(pdfQ));

      const res = await fetch('/api/admin/tests/generate-from-pdf', { method: 'POST', body: fd });
      if (!res.ok || !res.body) {
        let errMsg = `Server error (HTTP ${res.status}).`;
        try { const d = await res.json() as { error?: string }; if (d.error) errMsg = d.error; } catch { /* ignore */ }
        setGenError(errMsg); return;
      }
      const contentType = res.headers.get('Content-Type') ?? '';
      if (contentType.includes('ndjson')) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = ''; let doneTestId: string | null = null;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n'); buffer = lines.pop() ?? '';
          for (const line of lines) {
            const trimmed = line.trim(); if (!trimmed) continue;
            try {
              const msg = JSON.parse(trimmed) as Record<string, unknown>;
              if (msg.stage === 'starting') setGenProgress(`📄 Generating from PDF… (${msg.totalBatches as number} batches)`);
              else if (msg.stage === 'batch_complete') setGenProgress(`Batch ${msg.batch as number}/${msg.totalBatches as number} — ${msg.totalQuestions as number} questions`);
              else if (msg.stage === 'done') { doneTestId = msg.testId as string; setGenProgress('✅ PDF से questions generate हुए!'); }
              else if (msg.stage === 'error') setGenError((msg.error as string | undefined) ?? 'Generation failed.');
            } catch { /* skip */ }
          }
        }
        if (doneTestId) { await new Promise<void>((r) => setTimeout(r, 600)); router.push(`/admin/tests/${doneTestId}`); }
      } else {
        const data = await res.json() as { testId?: string; error?: string };
        if (!data.testId) { setGenError(data.error ?? 'Generation failed.'); return; }
        router.push(`/admin/tests/${data.testId}`);
      }
    } catch {
      setGenError('Request failed. Check your connection.');
    } finally {
      setGenerating(false);
      setGenProgress(null);
    }
  }

  async function handleDelete(testId: string) {
    if (deleteId === testId) {
      try {
        await fetch(`/api/admin/tests/${testId}`, { method: 'DELETE' });
        setTests(prev => prev.filter(t => t.id !== testId));
      } catch { /* silent */ }
      setDeleteId(null);
    } else {
      setDeleteId(testId);
      setTimeout(() => setDeleteId(null), 4000);
    }
  }

  async function handlePublishDirect(testId: string) {
    if (!window.confirm('Publish without validation? The test will go live immediately.')) return;
    setPublishingId(testId);
    try {
      const res = await fetch(`/api/admin/tests/${testId}/publish-direct`, { method: 'POST' });
      const data = await res.json() as { error?: string };
      if (res.ok) {
        await loadTests();
      } else {
        alert(data.error ?? 'Publish failed.');
      }
    } catch {
      alert('Network error. Please try again.');
    } finally {
      setPublishingId(null);
    }
  }

  // Filtered tests for the currently selected subject
  const subjectTests = tests.filter((t) => t.category === listingCategory);

  return (
    <div className="space-y-10">
      {/* ─── Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Subject-wise Tests</h1>
          <p className="text-sm text-slate-500 mt-1">Generate official TRE 4 full papers — 150 questions, 150 marks, 150 minutes</p>
        </div>
        <div className="flex gap-2">
          <a href="/admin/users"
            className="inline-flex items-center gap-2 border border-slate-300 text-slate-700 text-sm font-semibold px-4 py-2 rounded-xl transition-colors hover:bg-slate-50">
            👤 User Data
          </a>
          <a href="/admin/topics"
            className="inline-flex items-center gap-2 border border-slate-300 text-slate-700 text-sm font-semibold px-4 py-2 rounded-xl transition-colors hover:bg-slate-50">
            📋 Topics
          </a>
          <a href="/admin/tests"
            className="inline-flex items-center gap-2 border border-slate-300 text-slate-700 text-sm font-semibold px-4 py-2 rounded-xl transition-colors hover:bg-slate-50">
            ← Topic Tests
          </a>
          <a href="/admin/automation"
            className="inline-flex items-center gap-2 bg-brand-600 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors hover:bg-brand-700">
            ⚡ Automation
          </a>
        </div>
      </div>

      {/* ─── Generate Form ───────────────────────────────────────────────── */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-slate-800">Generate Subject Test Paper</h2>
          <div className="inline-flex rounded-xl border border-slate-200 overflow-hidden text-sm font-semibold">
            <button
              type="button"
              onClick={() => { setPdfMode(false); setPdfFile(null); }}
              className={`px-4 py-2 transition-colors ${!pdfMode ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              ✨ AI Generate
            </button>
            <button
              type="button"
              onClick={() => setPdfMode(true)}
              className={`px-4 py-2 transition-colors ${pdfMode ? 'bg-amber-500 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              📄 From PDF
            </button>
          </div>
        </div>
        <form onSubmit={(e) => { if (pdfMode) { void handleGenerateFromPdf(e); } else { void handleGenerate(e); } }} className="space-y-5">

          {/* Format selector */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Format</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTestFormat('FULL_PAPER')}
                className={`px-4 py-3 rounded-xl border-2 text-left transition-colors ${
                  testFormat === 'FULL_PAPER'
                    ? 'border-brand-500 bg-brand-50'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="font-bold text-sm text-slate-800">Full TRE 4 Paper</div>
                <div className="text-xs text-slate-500 mt-0.5">150Q · 150 marks · 150 min</div>
              </button>
              <button
                type="button"
                onClick={() => setTestFormat('CUSTOM_PRACTICE')}
                className={`px-4 py-3 rounded-xl border-2 text-left transition-colors ${
                  testFormat === 'CUSTOM_PRACTICE'
                    ? 'border-brand-500 bg-brand-50'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="font-bold text-sm text-slate-800">🛠 Custom Practice</div>
                <div className="text-xs text-slate-500 mt-0.5">1–200Q · admin-specified</div>
              </button>
            </div>

            {testFormat === 'FULL_PAPER' && (
              <div className="mt-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-800 space-y-1">
                <p className="font-semibold">Official BPSC TRE 4 paper</p>
                <p>• Exactly <strong>150 questions</strong>, 150 marks, <strong>2 hours 30 minutes</strong></p>
                <p>• Class 1–5: Language 30 + General Studies 120</p>
                <p>• Class 6–12: Language 30 + General Studies 40 + Subject 80</p>
                <p>• Questions follow SCERT Bihar / NCERT syllabus for the selected class level</p>
                <p>• New papers stay unique within the same class and subject series</p>
                <p>• Generation can take up to 15 minutes and continues automatically — do not close this tab</p>
              </div>
            )}
          </div>

          {testFormat === 'FULL_PAPER' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Class level</label>
                <select
                  value={paperLevel}
                  onChange={(e) => setPaperLevel(e.target.value as PaperLevel)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
                >
                  {PAPER_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {PAPER_LEVEL_LABELS[level].en} — {PAPER_LEVEL_LABELS[level].hi}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Language paper</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as PaperLanguage)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
                >
                  {PAPER_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>English + {lang}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Subject + Difficulty row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {!(testFormat === 'FULL_PAPER' && paperLevel === 'CLASS_1_5') && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Subject</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
              >
                {tre4SubjectSeries.map((s) => (
                  <option key={s.slug} value={s.category}>
                    {s.icon} {s.label} — {s.labelHi}
                  </option>
                ))}
              </select>
            </div>
            )}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
              >
                {VALID_DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Auto-generated test label */}
          <div className="bg-brand-50 border border-brand-200 rounded-xl px-4 py-3">
            <p className="text-xs font-semibold text-brand-700 mb-0.5">Auto-generated test label</p>
            <p className="text-sm font-bold text-brand-900">{autoTopic}</p>
            <p className="text-xs text-brand-500 mt-0.5">Based on {subjectTests.filter(t => t.status !== 'ARCHIVED').length} existing {listingCategory} test(s)</p>
          </div>

          {testFormat === 'FULL_PAPER' && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-500 mb-1.5">
                    Questions <span className="font-normal">(fixed)</span>
                  </label>
                  <div className="w-full border border-slate-200 bg-slate-50 rounded-xl px-3 py-2.5 text-sm text-slate-400 cursor-not-allowed">
                    150 questions · 150 marks
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-500 mb-1.5">
                    Duration <span className="font-normal">(fixed)</span>
                  </label>
                  <div className="w-full border border-slate-200 bg-slate-50 rounded-xl px-3 py-2.5 text-sm text-slate-400 cursor-not-allowed">
                    150 minutes (2 hours 30 minutes)
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <input type="checkbox" checked={isPaid} onChange={(e) => setIsPaid(e.target.checked)} />
                  Paid paper
                </label>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Price (₹)</label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={priceRupees}
                    onChange={(e) => setPriceRupees(Number(e.target.value))}
                    disabled={!isPaid}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:bg-slate-50"
                  />
                </div>
              </div>
            </>
          )}

          {/* CUSTOM_PRACTICE: editable fields */}
          {testFormat === 'CUSTOM_PRACTICE' && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Number of Questions <span className="text-slate-400 font-normal">(1–200)</span>
                </label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={totalQuestions}
                  onChange={(e) => setTotalQuestions(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Duration (minutes)
                </label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
                />
              </div>
            </div>
          )}

          {/* PDF upload — shown only in PDF mode */}
          {pdfMode && (
            <div className="rounded-xl border-2 border-dashed border-amber-300 bg-amber-50 p-5">
              <label className="block text-sm font-semibold text-amber-800 mb-2">📄 Upload PDF</label>
              <p className="text-xs text-amber-700 mb-3">
                Questions will be grounded in the PDF content. Subject selector sets the category/topic label.
                Use a text-based PDF (not scanned).
              </p>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm text-slate-700 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-amber-100 file:text-amber-800 hover:file:bg-amber-200 cursor-pointer"
              />
              {pdfFile && <p className="text-xs text-amber-700 mt-2">✅ {pdfFile.name} ({(pdfFile.size / 1024).toFixed(0)} KB)</p>}
            </div>
          )}

          {genError && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
              {genError}
            </div>
          )}

          {/* Progress display for FULL_SUBJECT_TEST streaming */}
          {generating && genProgress && (
            <div className="bg-brand-50 border border-brand-200 rounded-xl px-4 py-3">
              <div className="flex items-center gap-2 text-brand-700 text-sm font-medium mb-2">
                <span className="animate-spin inline-block">⏳</span>
                {genProgress}
              </div>
              {/* Extract batch number from progress message for progress bar */}
              {(() => {
                const match = genProgress.match(/Batch (\d+)\/(\d+)/);
                const current = match ? parseInt(match[1]) : genProgress.includes('✅') ? 10 : 0;
                const total = match ? parseInt(match[2]) : 10;
                const pct = Math.round((current / total) * 100);
                return (
                  <div className="w-full bg-brand-200 rounded-full h-2">
                    <div
                      className="bg-brand-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                );
              })()}
            </div>
          )}

          <button
            type="submit"
            disabled={generating || (pdfMode && !pdfFile)}
            className={`w-full font-bold py-3 rounded-xl transition-colors disabled:opacity-50 text-white ${pdfMode ? 'bg-amber-500 hover:bg-amber-600' : 'bg-brand-600 hover:bg-brand-700'}`}
          >
            {generating
              ? testFormat === 'FULL_PAPER'
                ? '⏳ Generating full paper… this can take up to 15 minutes'
                : '⏳ Generating… do not close this tab'
              : pdfMode
                ? pdfFile ? `📄 Generate ${autoTopic} from PDF` : '📄 Upload a PDF first'
                : `✨ Generate ${autoTopic}`}
          </button>
        </form>
      </div>

      {/* ─── Test list for selected subject ─────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-800">
            {listingCategory} Tests
            <span className="ml-2 text-sm font-normal text-slate-400">({subjectTests.length})</span>
          </h2>
          <button
            onClick={() => void loadTests()}
            className="text-xs text-brand-600 hover:text-brand-800 font-semibold"
          >
            ↻ Refresh
          </button>
        </div>

        {loading ? (
          <p className="text-slate-400 text-sm">Loading…</p>
        ) : subjectTests.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-8 text-center">
            <p className="text-slate-400 text-sm">No {listingCategory} tests generated yet. Use the form above to create the first one.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {subjectTests.map((test, idx) => (
              <div key={test.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center gap-4">
                <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 font-bold text-sm flex items-center justify-center shrink-0">
                  {idx + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-0.5">
                    <span className="font-semibold text-slate-800 text-sm truncate">{test.titleEn}</span>
                    <StatusBadge status={test.status} />
                  </div>
                  <div className="text-xs text-slate-400">
                    {test.totalQuestions}Q · {test.durationMinutes} min · {test.difficulty}{test.isPaid ? ' · Paid' : ''} · Created {formatDate(test.createdAt)}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Link
                    href={`/admin/tests/${test.id}`}
                    className="text-xs font-semibold text-brand-600 hover:text-brand-800 border border-brand-200 px-3 py-1.5 rounded-lg hover:bg-brand-50 transition-colors"
                  >
                    View →
                  </Link>
                  {['GENERATED', 'VALIDATION_FAILED'].includes(test.status) && (
                    <button
                      onClick={() => void handlePublishDirect(test.id)}
                      className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors border ${
                        publishingId === test.id
                          ? 'bg-amber-500 text-white border-amber-500 opacity-70'
                          : 'bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100'
                      }`}
                    >
                      {publishingId === test.id ? 'Publishing…' : '⚡ Publish'}
                    </button>
                  )}
                  <button
                    onClick={() => void handleDelete(test.id)}
                    className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors border ${
                      deleteId === test.id
                        ? 'bg-red-600 text-white border-red-600'
                        : 'text-red-500 border-red-200 hover:bg-red-50'
                    }`}
                  >
                    {deleteId === test.id ? 'Confirm Delete' : 'Delete'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ─── All subject-series tests (collapsed view) ───────────────────── */}
      {tests.filter(t => t.category !== listingCategory).length > 0 && (
        <div>
          <h2 className="text-base font-bold text-slate-600 mb-3">Other Subject Tests</h2>
          <div className="space-y-2">
            {tests.filter(t => t.category !== listingCategory).map((test) => (
              <div key={test.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <span className="font-medium text-slate-700 text-sm truncate block">{test.titleEn}</span>
                  <span className="text-xs text-slate-400">{test.category} · {test.totalQuestions}Q · <StatusBadge status={test.status} /></span>
                </div>
                <Link
                  href={`/admin/tests/${test.id}`}
                  className="text-xs font-semibold text-brand-600 hover:text-brand-800 shrink-0"
                >
                  View →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
