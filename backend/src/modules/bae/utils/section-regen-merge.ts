import { countReadableWords } from './draft-meta';
import { ABSOLUTE_MIN_WORDS } from './draft-length-target';
import { draftBodySimilarityPct } from './draft-similarity';
import { selectedTextChanged } from './draft-similarity';

/** If the LLM returns only the rewritten passage, splice it into the full draft. */
export function mergeSectionRegenBody(
  originalBody: string,
  selectedText: string,
  llmRaw: string,
): string {
  const trimmed = llmRaw
    .trim()
    .replace(/^```(?:markdown|md)?\s*\n?/i, '')
    .replace(/\n?```\s*$/i, '');

  if (/^---\r?\n[\s\S]*?\r?\n---/.test(trimmed)) {
    return trimmed;
  }

  if (originalBody.includes(selectedText)) {
    return originalBody.replace(selectedText, trimmed);
  }

  return trimmed;
}

export function validateSectionRegenResult(
  originalBody: string,
  nextBody: string,
  selectedText: string,
  originalWordCount: number,
): string | null {
  if (!selectedTextChanged(originalBody, nextBody, selectedText)) {
    return 'Section regeneration did not change the selected passage — try a more specific instruction';
  }

  const replacedPassage = extractReplacedPassage(originalBody, nextBody, selectedText);
  if (
    replacedPassage &&
    draftBodySimilarityPct(selectedText, replacedPassage) >= 88
  ) {
    return 'Section edit too similar to the original — request a stronger rewrite';
  }

  if (!/^---\r?\n[\s\S]*?\r?\n---/.test(nextBody)) {
    return 'Updated draft is missing YAML frontmatter';
  }

  const wordCount = countReadableWords(nextBody);
  const floor = Math.max(ABSOLUTE_MIN_WORDS, Math.floor(originalWordCount * 0.7));
  if (wordCount < floor) {
    return `Updated draft too short after section edit (${wordCount} words; need ≥${floor})`;
  }

  return null;
}

function extractReplacedPassage(
  originalBody: string,
  nextBody: string,
  selectedText: string,
): string | null {
  const idx = originalBody.indexOf(selectedText);
  if (idx < 0) return null;
  const before = originalBody.slice(0, idx);
  const after = originalBody.slice(idx + selectedText.length);
  if (!nextBody.startsWith(before) || !nextBody.endsWith(after)) return null;
  return nextBody.slice(before.length, nextBody.length - after.length);
}
