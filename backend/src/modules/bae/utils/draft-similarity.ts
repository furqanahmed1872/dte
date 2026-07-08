import { stripDraftBodyForWordCount } from './draft-meta';

function tokenize(body: string): Set<string> {
  const cleaned = stripDraftBodyForWordCount(body).toLowerCase();
  return new Set(cleaned.split(/\s+/).filter((w) => /[a-zA-Z0-9]/.test(w)));
}

/** Jaccard similarity on reader-facing words (0–100). */
export function draftBodySimilarityPct(a: string, b: string): number {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 && setB.size === 0) return 100;
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : Math.round((intersection / union) * 100);
}

export const MAX_FULL_REGENERATE_SIMILARITY_PCT = 88;

export function isTooSimilarForFullRegenerate(previousBody: string, nextBody: string): boolean {
  return draftBodySimilarityPct(previousBody, nextBody) >= MAX_FULL_REGENERATE_SIMILARITY_PCT;
}

export function selectedTextChanged(previousBody: string, nextBody: string, selectedText: string): boolean {
  const needle = selectedText.trim();
  if (!needle || needle.length < 20) return true;
  if (!previousBody.includes(needle) && nextBody.includes(needle)) return true;
  const idx = previousBody.indexOf(needle);
  if (idx < 0) return true;
  const before = previousBody.slice(0, idx);
  const after = previousBody.slice(idx + needle.length);
  const nextSlice = nextBody.slice(before.length, nextBody.length - after.length);
  return nextSlice.trim() !== needle.trim();
}
