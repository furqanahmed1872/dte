import { describe, expect, test } from 'bun:test';
import {
  draftBodySimilarityPct,
  isTooSimilarForFullRegenerate,
  selectedTextChanged,
} from '../draft-similarity';

describe('draft-similarity', () => {
  test('detects near-duplicate drafts', () => {
    const a = '# Title\n\n> **INTRO** — Lead.\n\n## One\n\nParagraph about tax deadlines for Q3.';
    const b = '# Title\n\n> **INTRO** — Lead.\n\n## One\n\nParagraph about tax deadlines for Q3.';
    expect(draftBodySimilarityPct(a, b)).toBeGreaterThanOrEqual(95);
    expect(isTooSimilarForFullRegenerate(a, b)).toBe(true);
  });

  test('allows materially different drafts', () => {
    const a = '# Title\n\n## Section A\n\n' + 'alpha beta gamma '.repeat(40);
    const b = '# Title\n\n## Different Heading\n\n' + 'delta epsilon zeta '.repeat(40);
    expect(isTooSimilarForFullRegenerate(a, b)).toBe(false);
  });

  test('selectedTextChanged detects section rewrite', () => {
    const prev = 'Intro\n\nOld paragraph about estimated taxes.\n\nTail';
    const next = 'Intro\n\nNew paragraph about quarterly payments and deadlines.\n\nTail';
    expect(selectedTextChanged(prev, next, 'Old paragraph about estimated taxes.')).toBe(true);
  });
});
