import { describe, expect, test } from 'bun:test';
import {
  enforceDraftSourceAttribution,
  normalizeDraftMarkdown,
  validateBaeBlogDraft,
} from '../content-generate-draft';
import type { ContentGenerationGraphState } from '../../content-generation.graph';

const briefProfile = {
  tier: 'BRIEF' as const,
  minWords: 280,
  targetWords: 400,
  maxWords: 550,
  minSections: 2,
  excerptPromptChars: 450,
  insufficientEvidence: false,
  rationale: 'test brief',
};

function sampleDraft(bodyExtra: string, minWords = 450): string {
  const body = `# Title

> **INTRO** — Lead sentence for CPA review.

## Section One

${bodyExtra}

> **Source:** Internal Revenue Service — "supporting fragment"

## Section Two

Second paragraph with enough words to pass minimum length when repeated across sections.

> **Source:** Tax Foundation — "another fragment"

## Section Three

Third section adds practical implications for business owners reviewing this topic with their CPA.

> **Source:** Internal Revenue Service — "third fragment"

## Section Four

Fourth section covers next steps and what to verify before filing or making estimated payments.

> **Source:** Tax Foundation — "fourth fragment"
`;

  const words = bodyExtra.split(/\s+/).length + 120;
  const padding = words < minWords ? 'word '.repeat(minWords - words) : '';

  return `---
slug: sample-title
title: Sample Title
excerpt: Summary for cards.
---

${body.replace(bodyExtra, `${bodyExtra} ${padding}`)}`;
}

describe('validateBaeBlogDraft word count', () => {
  test('normalizeDraftMarkdown injects excerpt when LLM omits it', () => {
    const state = {
      topicTitle: 'Credit Income Report',
      topicSummary: 'How lenders read business credit reports.',
      topicCategories: ['tax'],
    } as ContentGenerationGraphState;

    const raw = `---
slug: credit-income-report
title: Credit Income Report
category: Tax Planning & Strategy
date: 2026-06-30
---

# Credit Income Report

> **INTRO** — Lead for CPA review.

## Section One

Body grounded in sources.

> **Source:** IRS — "supporting fragment"

## Section Two

More implications for owners.

> **Source:** Tax Foundation — "another fragment"

## Section Three

Next steps with your CPA.

> **Source:** IRS — "third fragment"
`;

    const normalized = normalizeDraftMarkdown(raw, state, []);
    const validationError = validateBaeBlogDraft(normalized, 2, { lengthProfile: briefProfile });
    expect(validationError).not.toBe('missing excerpt in frontmatter');
    expect(normalized).toMatch(/excerpt: How lenders read business credit reports/);
  });

  test('rejects drafts below minimum word count', () => {
    const short = `---
slug: short
title: Short
excerpt: Brief.
---

# Short

> **INTRO** — Brief.

## Body

Tiny post with only one section which is not enough for medium article structure.

> **Source:** IRS — "quote"

## More Body

Still too short overall.

> **Source:** Tax Foundation — "quote"

## Third

Another short block.

> **Source:** IRS — "quote"
`;
    expect(validateBaeBlogDraft(short, 2, { lengthProfile: briefProfile })).toMatch(/too short/);
  });

  test('accepts medium-length draft with source lines', () => {
    const filler = 'grounded '.repeat(780);
    const md = sampleDraft(filler, 450);
    expect(validateBaeBlogDraft(md, 2)).toBeNull();
  });

  test('brief tier accepts shorter draft', () => {
    const filler = 'grounded '.repeat(320);
    const md = sampleDraft(filler, 320);
    expect(validateBaeBlogDraft(md, 2, { lengthProfile: briefProfile })).toBeNull();
  });

  test('enforceDraftSourceAttribution pads missing source lines before validation', () => {
    const excerpts = Array.from({ length: 7 }, (_, i) => ({
      sourceRef: `S${i + 1}`,
      fetchLogId: `log-${i}`,
      sourceName: `Source ${i + 1}`,
      businessKey: `BK${i}`,
      website: 'irs.gov',
      pageUrl: `https://irs.gov/${i}`,
      text: `Excerpt ${i + 1} with enough words for the prompt.`,
      fullText: `Full excerpt ${i + 1} with enough words for grounding checks.`,
      pageTitle: 'Page',
    }));

    const fourSourceDraft = sampleDraft('word '.repeat(400), 450);
    const sourceCountBefore = (fourSourceDraft.match(/^>\s*\*\*Source:\*\*/gim) ?? []).length;
    expect(sourceCountBefore).toBeLessThan(6);

    const enforced = enforceDraftSourceAttribution(fourSourceDraft, excerpts);
    const sourceCountAfter = (enforced.match(/^>\s*\*\*Source:\*\*/gim) ?? []).length;
    expect(sourceCountAfter).toBeGreaterThanOrEqual(6);

    const sourceError = validateBaeBlogDraft(enforced, excerpts.length, { lengthProfile: briefProfile });
    expect(sourceError).toBeNull();
  });
});
