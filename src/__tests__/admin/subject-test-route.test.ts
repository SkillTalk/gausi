/**
 * Subject Test Route — format routing tests.
 *
 * FULL_PAPER: official 150Q / 150min paper, streamed NDJSON
 * CUSTOM_PRACTICE: existing generateTest path
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGenerateFullPaper = vi.fn();
const mockFindResumableFullPaper = vi.fn();
const mockGenerateTest = vi.fn();
const mockGenerateTestBatched = vi.fn();

vi.mock('@/lib/admin/full-paper-generation.service', () => ({
  generateFullPaper: (...args: unknown[]) => mockGenerateFullPaper(...args),
  findResumableFullPaper: (...args: unknown[]) => mockFindResumableFullPaper(...args),
  FULL_PAPER_WALL_CLOCK_MS: 15 * 60 * 1000,
}));

vi.mock('@/lib/admin/generation.service', () => ({
  generateTest: (...args: unknown[]) => mockGenerateTest(...args),
  generateTestBatched: (...args: unknown[]) => mockGenerateTestBatched(...args),
}));

vi.mock('@/content/exams/tre4/subjects', () => ({
  SUBJECT_SERIES_CATEGORIES: ['Physics', 'Music', 'English', 'Computer Science'],
  tre4SubjectsByCategory: {
    Physics: { slug: 'physics', category: 'Physics', label: 'Physics', labelHi: 'भौतिकी', icon: '⚛️', gradient: '' },
    Music: { slug: 'music', category: 'Music', label: 'Music', labelHi: 'संगीत', icon: '🎵', gradient: '' },
    English: { slug: 'english', category: 'English', label: 'English', labelHi: 'अंग्रेज़ी', icon: '📖', gradient: '' },
    'Computer Science': { slug: 'cs', category: 'Computer Science', label: 'Computer Science', labelHi: 'कंप्यूटर विज्ञान', icon: '💻', gradient: '' },
  },
}));

import { POST } from '@/app/api/admin/subject-tests/generate/route';

function makeRequest(body: Record<string, unknown>): Request {
  return new Request('http://localhost/api/admin/subject-tests/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function makeSuccess(testId = 'test-001') {
  return { ok: true, testId, slug: 'physics-test-1', generationMs: 5000 };
}

async function readNdjson(res: Response): Promise<Record<string, unknown>[]> {
  const text = await res.text();
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

const BASE_FULL = {
  exam: 'BPSC TRE 4',
  category: 'Physics',
  topic: 'Physics — Test 1',
  difficulty: 'Moderate',
  testFormat: 'FULL_PAPER',
  paperLevel: 'CLASS_11_12',
  language: 'Hindi',
};

const BASE_CUSTOM = {
  exam: 'BPSC TRE 4',
  category: 'Physics',
  topic: 'Physics — Test 1',
  difficulty: 'Moderate',
  testFormat: 'CUSTOM_PRACTICE',
  totalQuestions: 25,
  durationMinutes: 30,
};

describe('FULL_PAPER routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenerateFullPaper.mockResolvedValue(makeSuccess());
    mockFindResumableFullPaper.mockResolvedValue(null);
    process.env.OPENAI_API_KEY = 'sk-test';
  });

  it('routes FULL_PAPER to generateFullPaper, not generateTest', async () => {
    const res = await POST(makeRequest(BASE_FULL));
    await readNdjson(res);
    expect(mockGenerateFullPaper).toHaveBeenCalledTimes(1);
    expect(mockGenerateTest).not.toHaveBeenCalled();
  });

  it('ignores client-provided totalQuestions for FULL_PAPER', async () => {
    const res = await POST(makeRequest({ ...BASE_FULL, totalQuestions: 50, durationMinutes: 50 }));
    await readNdjson(res);
    const callArg = mockGenerateFullPaper.mock.calls[0][0] as Record<string, unknown>;
    expect(callArg).not.toHaveProperty('totalQuestions');
    expect(callArg).not.toHaveProperty('durationMinutes');
  });

  it('passes paperLevel, language, category, topic, difficulty to service', async () => {
    const res = await POST(makeRequest(BASE_FULL));
    await readNdjson(res);
    const callArg = mockGenerateFullPaper.mock.calls[0][0] as Record<string, unknown>;
    expect(callArg.category).toBe('Physics');
    expect(callArg.subjectLabel).toBe('Physics');
    expect(callArg.topic).toBe('Physics — Test 1');
    expect(callArg.difficulty).toBe('Moderate');
    expect(callArg.paperLevel).toBe('CLASS_11_12');
    expect(callArg.language).toBe('Hindi');
  });

  it('passes resume testId to generateFullPaper', async () => {
    const res = await POST(makeRequest({ ...BASE_FULL, testId: 'paper-resume-1' }));
    await readNdjson(res);
    const opts = mockGenerateFullPaper.mock.calls[0][2] as { resumeTestId?: string };
    expect(opts.resumeTestId).toBe('paper-resume-1');
  });

  it('resumes an unfinished paper when Generate is clicked again', async () => {
    mockFindResumableFullPaper.mockResolvedValue('paper-incomplete-1');
    const res = await POST(makeRequest(BASE_FULL));
    await readNdjson(res);
    const opts = mockGenerateFullPaper.mock.calls[0][2] as { resumeTestId?: string };
    expect(opts.resumeTestId).toBe('paper-incomplete-1');
  });

  it('streams continue so the client can resume within the Hobby limit', async () => {
    mockGenerateFullPaper.mockResolvedValue({
      ok: true,
      continue: true,
      testId: 'test-001',
      slug: 'physics-test-1',
      completedQuestions: 45,
      nextBatch: 4,
      totalBatches: 11,
    });
    const res = await POST(makeRequest(BASE_FULL));
    const events = await readNdjson(res);
    const cont = events.find((e) => e.stage === 'continue');
    expect(cont?.testId).toBe('test-001');
    expect(cont?.completedQuestions).toBe(45);
    expect(cont?.nextBatch).toBe(4);
  });

  it('streams done with format=FULL_PAPER and totalQuestions=150', async () => {
    const res = await POST(makeRequest(BASE_FULL));
    expect(res.status).toBe(200);
    const events = await readNdjson(res);
    const done = events.find((e) => e.stage === 'done');
    expect(done?.testId).toBe('test-001');
    expect(done?.format).toBe('FULL_PAPER');
    expect(done?.totalQuestions).toBe(150);
    expect(done?.durationMinutes).toBe(150);
  });

  it('AI_CALL failure is streamed as an error event', async () => {
    mockGenerateFullPaper.mockResolvedValue({ ok: false, error: 'OpenAI timeout', stage: 'AI_CALL' });
    const res = await POST(makeRequest(BASE_FULL));
    const events = await readNdjson(res);
    expect(events.some((e) => e.stage === 'error')).toBe(true);
  });

  it('error stream does not include stack trace or API key', async () => {
    mockGenerateFullPaper.mockResolvedValue({ ok: false, error: 'Something failed', stage: 'AI_CALL' });
    const res = await POST(makeRequest(BASE_FULL));
    const text = JSON.stringify(await readNdjson(res));
    expect(text).not.toContain('sk-test');
    expect(text).not.toContain('at Object');
    expect(text).not.toContain('stack');
  });

  it('rejects invalid category with 400', async () => {
    const res = await POST(makeRequest({ ...BASE_FULL, category: 'InvalidSubject' }));
    expect(res.status).toBe(400);
    expect(mockGenerateFullPaper).not.toHaveBeenCalled();
  });

  it('rejects missing paperLevel with 400', async () => {
    const res = await POST(makeRequest({ ...BASE_FULL, paperLevel: '' }));
    expect(res.status).toBe(400);
    expect(mockGenerateFullPaper).not.toHaveBeenCalled();
  });

  it('rejects missing topic with 400', async () => {
    const res = await POST(makeRequest({ ...BASE_FULL, topic: '' }));
    expect(res.status).toBe(400);
    expect(mockGenerateFullPaper).not.toHaveBeenCalled();
  });

  it('rejects invalid difficulty with 400', async () => {
    const res = await POST(makeRequest({ ...BASE_FULL, difficulty: 'Legendary' }));
    expect(res.status).toBe(400);
    expect(mockGenerateFullPaper).not.toHaveBeenCalled();
  });

  it('returns 503 when OPENAI_API_KEY is missing', async () => {
    delete process.env.OPENAI_API_KEY;
    const res = await POST(makeRequest(BASE_FULL));
    expect(res.status).toBe(503);
    process.env.OPENAI_API_KEY = 'sk-test';
  });

  it('defaults to FULL_PAPER when testFormat is absent', async () => {
    const noFormat = {
      exam: BASE_FULL.exam,
      category: BASE_FULL.category,
      topic: BASE_FULL.topic,
      difficulty: BASE_FULL.difficulty,
      paperLevel: BASE_FULL.paperLevel,
      language: BASE_FULL.language,
    };
    const res = await POST(makeRequest(noFormat as typeof BASE_FULL));
    await readNdjson(res);
    expect(mockGenerateFullPaper).toHaveBeenCalledTimes(1);
    expect(mockGenerateTest).not.toHaveBeenCalled();
  });

  it('Class 1-5 papers do not require a specialist subject', async () => {
    const res = await POST(makeRequest({ ...BASE_FULL, paperLevel: 'CLASS_1_5', category: '' }));
    await readNdjson(res);
    expect(mockGenerateFullPaper).toHaveBeenCalledTimes(1);
    const callArg = mockGenerateFullPaper.mock.calls[0][0] as Record<string, unknown>;
    expect(callArg.category).toBe('General Studies');
  });
});

describe('CUSTOM_PRACTICE routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenerateTest.mockResolvedValue(makeSuccess());
    mockGenerateTestBatched.mockResolvedValue(makeSuccess());
    process.env.OPENAI_API_KEY = 'sk-test';
  });

  it('routes CUSTOM_PRACTICE to generateTest, not generateFullPaper', async () => {
    await POST(makeRequest(BASE_CUSTOM));
    expect(mockGenerateTest).toHaveBeenCalledTimes(1);
    expect(mockGenerateFullPaper).not.toHaveBeenCalled();
  });

  it('preserves client totalQuestions for CUSTOM_PRACTICE', async () => {
    await POST(makeRequest({ ...BASE_CUSTOM, totalQuestions: 20 }));
    const callArg = mockGenerateTest.mock.calls[0][0] as { totalQuestions: number };
    expect(callArg.totalQuestions).toBe(20);
  });

  it('preserves client durationMinutes for CUSTOM_PRACTICE', async () => {
    await POST(makeRequest({ ...BASE_CUSTOM, durationMinutes: 45 }));
    const callArg = mockGenerateTest.mock.calls[0][0] as { durationMinutes: number };
    expect(callArg.durationMinutes).toBe(45);
  });

  it.each([
    [1, true],
    [200, true],
    [0, false],
    [201, false],
  ])('totalQuestions=%i → valid=%s', async (totalQuestions, valid) => {
    const res = await POST(makeRequest({ ...BASE_CUSTOM, totalQuestions }));
    if (valid) {
      expect(res.status).toBe(200);
    } else {
      expect(res.status).toBe(400);
    }
  });

  it.each([
    [5, true],
    [180, true],
    [4, false],
    [181, false],
  ])('durationMinutes=%i → valid=%s', async (durationMinutes, valid) => {
    const res = await POST(makeRequest({ ...BASE_CUSTOM, durationMinutes }));
    if (valid) {
      expect(res.status).toBe(200);
    } else {
      expect(res.status).toBe(400);
    }
  });

  it('returns 200 with format=CUSTOM_PRACTICE and actual question count', async () => {
    const res = await POST(makeRequest({ ...BASE_CUSTOM, totalQuestions: 25 }));
    expect(res.status).toBe(200);
    const body = await res.json() as Record<string, unknown>;
    expect(body.format).toBe('CUSTOM_PRACTICE');
    expect(body.totalQuestions).toBe(25);
  });
});

describe('Unknown or malformed testFormat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenerateTest.mockResolvedValue(makeSuccess());
    mockGenerateFullPaper.mockResolvedValue(makeSuccess());
    mockFindResumableFullPaper.mockResolvedValue(null);
    process.env.OPENAI_API_KEY = 'sk-test';
  });

  it('unknown testFormat value returns 400, not silently routed to CUSTOM', async () => {
    const res = await POST(makeRequest({ ...BASE_FULL, testFormat: 'MAINS_PAPER' }));
    expect(res.status).toBe(400);
    expect(mockGenerateTest).not.toHaveBeenCalled();
    expect(mockGenerateFullPaper).not.toHaveBeenCalled();
  });

  it('testFormat=null is treated as absent and defaults to FULL (not silently routed to CUSTOM)', async () => {
    const res = await POST(makeRequest({ ...BASE_FULL, testFormat: null }));
    if (res.headers.get('Content-Type')?.includes('ndjson')) await readNdjson(res);
    expect(mockGenerateTest).not.toHaveBeenCalled();
  });

  it('empty testFormat string returns 400', async () => {
    const res = await POST(makeRequest({ ...BASE_FULL, testFormat: '' }));
    expect(res.status).toBe(400);
    expect(mockGenerateTest).not.toHaveBeenCalled();
    expect(mockGenerateFullPaper).not.toHaveBeenCalled();
  });
});

describe('Invalid request body', () => {
  beforeEach(() => { process.env.OPENAI_API_KEY = 'sk-test'; });

  it('non-JSON body returns 400', async () => {
    const req = new Request('http://localhost/api/admin/subject-tests/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: 'not json',
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
