/**
 * Parse helpers for a saved full-paper GPT batch response.
 * Reused output still has to pass schema and uniqueness checks before it is
 * written onto the paper.
 */

import type { AIGenerationResult } from '@/types/generated-test';

export function extractJsonPayload(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return (fenced?.[1] ?? trimmed).trim();
}

export function parseGenerationJson(raw: string): AIGenerationResult | null {
  try {
    const parsed = JSON.parse(extractJsonPayload(raw)) as AIGenerationResult;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.questions)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
