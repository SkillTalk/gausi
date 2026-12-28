import { describe, expect, it } from 'vitest';
import { extractJsonPayload, parseGenerationJson } from '@/lib/admin/batch-output';

describe('saved GPT batch output', () => {
  it('reads JSON even when the model wraps it in a markdown fence', () => {
    const raw = '```json\n{"questions":[{"order":1}]}\n```';
    expect(extractJsonPayload(raw)).toBe('{"questions":[{"order":1}]}');
    expect(parseGenerationJson(raw)?.questions).toHaveLength(1);
  });

  it('returns null for unusable saved output so a new GPT call can replace it', () => {
    expect(parseGenerationJson('not json')).toBeNull();
    expect(parseGenerationJson('{"titleEn":"x"}')).toBeNull();
  });
});
