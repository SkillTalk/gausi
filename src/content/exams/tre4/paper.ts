/**
 * Official BPSC TRE 4.0 written-exam pattern.
 *
 * Source: BPSC School Teacher TRE 4.0 syllabus / advertisement.
 * Every full paper is 150 MCQs, 150 marks, 150 minutes (2 hours 30 minutes).
 *
 * Class 1–5:  Language 30 + General Studies 120
 * Class 6–12: Language 30 + General Studies 40 + Subject 80
 *
 * Language is qualifying (English + Hindi / Urdu / Bangla).
 * Syllabus follows SCERT Bihar and NCERT textbooks at the post's minimum qualification level.
 */

export const FULL_PAPER_QUESTIONS = 150;
export const FULL_PAPER_MARKS = 150;
export const FULL_PAPER_MINUTES = 150;

export const PAPER_LEVELS = ['CLASS_1_5', 'CLASS_6_8', 'CLASS_9_10', 'CLASS_11_12'] as const;
export type PaperLevel = (typeof PAPER_LEVELS)[number];

export const PAPER_LANGUAGES = ['Hindi', 'Urdu', 'Bangla'] as const;
export type PaperLanguage = (typeof PAPER_LANGUAGES)[number];

export const PAPER_LEVEL_LABELS: Record<PaperLevel, { en: string; hi: string }> = {
  CLASS_1_5: { en: 'Class 1–5', hi: 'वर्ग 1–5' },
  CLASS_6_8: { en: 'Class 6–8', hi: 'वर्ग 6–8' },
  CLASS_9_10: { en: 'Class 9–10', hi: 'वर्ग 9–10' },
  CLASS_11_12: { en: 'Class 11–12', hi: 'वर्ग 11–12' },
};

export const PAPER_LEVEL_SLUGS: Record<PaperLevel, string> = {
  CLASS_1_5: 'class-1-5',
  CLASS_6_8: 'class-6-8',
  CLASS_9_10: 'class-9-10',
  CLASS_11_12: 'class-11-12',
};

export function paperLevelFromSlug(slug: string): PaperLevel | null {
  const match = PAPER_LEVELS.find((level) => PAPER_LEVEL_SLUGS[level] === slug);
  return match ?? null;
}

export function paidSeriesHref(level: PaperLevel, subjectSlug: string): string {
  return `/paid/series/${PAPER_LEVEL_SLUGS[level]}/${subjectSlug}`;
}

export type PaperPart = 'LANGUAGE' | 'GENERAL_STUDIES' | 'SUBJECT';

export type PaperBatchSpec = {
  count: number;
  part: PaperPart;
  category: string;
  topicFocus: string;
  scope: string;
};

const SOURCE_RULES = [
  'Write original questions. Do not copy wording from commercial guide books, coaching PDFs, or previous leaked papers.',
  'Ground every fact in freely available SCERT Bihar textbooks (https://scert.bihar.gov.in/textbooks) and NCERT textbooks (https://ncert.nic.in/textbook.php), at the level of the minimum qualification for this post.',
  'If a fact is not standard textbook knowledge, do not invent it.',
  'Each question must have exactly one correct option among A–D. Option E is reserved for "I do not want to answer".',
].join('\n');

function languageScope(language: PaperLanguage, half: 'English' | PaperLanguage): string {
  return [
    `BPSC TRE 4 Part I Language (qualifying). This batch tests practical working knowledge of ${half}.`,
    `The candidate's language paper is English and ${language}.`,
    half === 'English'
      ? 'Cover grammar, vocabulary, comprehension, sentence correction, and classroom-level usage of English.'
      : `Cover grammar, vocabulary, comprehension, sentence correction, and classroom-level usage of ${half}.`,
    'Questions should match a school-teacher qualifying language paper, not literary research.',
    'Put the tested word, sentence, or passage inside the question text. Do not write only "choose the synonym" or "सही पर्यायवाची चुनिए".',
    SOURCE_RULES,
  ].join('\n');
}

function gsScope(level: PaperLevel, topicFocus: string, count: number): string {
  const levelNote =
    level === 'CLASS_1_5'
      ? 'Class 1–5 General Studies. Include the official Part II areas: elementary mathematics, mental ability, general awareness, general science, social science, Indian National Movement, geography, and environment.'
      : `${PAPER_LEVEL_LABELS[level].en} General Studies. Official Part II areas: elementary mathematics, general awareness, general science, Indian National Movement, and geography. Questions should relate to the school curriculum for this class group.`;

  return [
    `BPSC TRE 4 Part II General Studies. Generate exactly ${count} questions on: ${topicFocus}.`,
    levelNote,
    SOURCE_RULES,
  ].join('\n');
}

function subjectScope(level: PaperLevel, subjectLabel: string): string {
  return [
    `BPSC TRE 4 Part III Subject paper for ${subjectLabel}, ${PAPER_LEVEL_LABELS[level].en}.`,
    `Questions must primarily assess ${subjectLabel} as examined for this class group.`,
    `Cover a variety of sub-topics from the SCERT/NCERT ${subjectLabel} syllabus. Do not restrict the batch to one chapter.`,
    SOURCE_RULES,
  ].join('\n');
}

function languageBatches(language: PaperLanguage): PaperBatchSpec[] {
  return [
    {
      count: 15,
      part: 'LANGUAGE',
      category: 'Language — English',
      topicFocus: 'English qualifying language',
      scope: languageScope(language, 'English'),
    },
    {
      count: 15,
      part: 'LANGUAGE',
      category: `Language — ${language}`,
      topicFocus: `${language} qualifying language`,
      scope: languageScope(language, language),
    },
  ];
}

function primaryGsBatches(): PaperBatchSpec[] {
  const rows: Array<[number, string]> = [
    [20, 'Elementary Mathematics'],
    [15, 'Mental Ability'],
    [15, 'General Awareness, including Bihar and India'],
    [20, 'General Science'],
    [15, 'Social Science'],
    [15, 'Indian National Movement, including Bihar'],
    [10, 'Geography'],
    [10, 'Environment'],
  ];
  return rows.map(([count, topicFocus]) => ({
    count,
    part: 'GENERAL_STUDIES' as const,
    category: `General Studies — ${topicFocus.split(',')[0]}`,
    topicFocus,
    scope: gsScope('CLASS_1_5', topicFocus, count),
  }));
}

function middleGsBatches(level: PaperLevel): PaperBatchSpec[] {
  const rows: Array<[number, string]> = [
    [10, 'Elementary Mathematics'],
    [8, 'General Awareness, including Bihar and India'],
    [8, 'General Science'],
    [7, 'Indian National Movement, including Bihar'],
    [7, 'Geography'],
  ];
  return rows.map(([count, topicFocus]) => ({
    count,
    part: 'GENERAL_STUDIES' as const,
    category: `General Studies — ${topicFocus.split(',')[0]}`,
    topicFocus,
    scope: gsScope(level, topicFocus, count),
  }));
}

function subjectBatches(level: PaperLevel, subjectLabel: string): PaperBatchSpec[] {
  return [20, 20, 20, 20].map((count, idx) => ({
    count,
    part: 'SUBJECT' as const,
    category: subjectLabel,
    topicFocus: `${subjectLabel} part ${idx + 1} of 4`,
    scope: subjectScope(level, subjectLabel),
  }));
}

export function buildFullPaperBatches(
  level: PaperLevel,
  language: PaperLanguage,
  subjectLabel: string,
): PaperBatchSpec[] {
  if (level === 'CLASS_1_5') {
    return [...languageBatches(language), ...primaryGsBatches()];
  }
  return [
    ...languageBatches(language),
    ...middleGsBatches(level),
    ...subjectBatches(level, subjectLabel),
  ];
}

export function fullPaperQuestionCount(batches: PaperBatchSpec[]): number {
  return batches.reduce((sum, batch) => sum + batch.count, 0);
}

/**
 * Returns the next batch index for a saved question count.
 * `batches.length` means the paper is complete. `null` means the count is not
 * on a batch boundary, so generation cannot resume safely.
 */
export function nextFullPaperBatchIndex(batches: PaperBatchSpec[], savedCount: number): number | null {
  if (!Number.isInteger(savedCount) || savedCount < 0) return null;
  let cursor = 0;
  for (let i = 0; i < batches.length; i++) {
    if (savedCount === cursor) return i;
    cursor += batches[i].count;
    if (savedCount < cursor) return null;
  }
  return savedCount === cursor ? batches.length : null;
}

export function paperCategory(level: PaperLevel, subjectCategory: string): string {
  return level === 'CLASS_1_5' ? 'General Studies' : subjectCategory;
}
