import { describe, expect, test } from 'bun:test';
import { mergeSectionRegenBody } from '../section-regen-merge';

const BODY = `---
title: tax
---

# tax

Original paragraph one with enough words for testing.

> **Source:** IRS — "quote"

Second paragraph stays intact.

> **Source:** IRS — "quote2"
`;

describe('section-regen-merge', () => {
  test('splices passage-only LLM output into full draft', () => {
    const selected = 'Original paragraph one with enough words for testing.';
    const llm = 'Rewritten paragraph with clearer CPA-review wording and new facts.';
    const merged = mergeSectionRegenBody(BODY, selected, llm);
    expect(merged).toContain('Rewritten paragraph');
    expect(merged).toContain('Second paragraph stays intact');
    expect(merged).toMatch(/^---\r?\n/);
  });
});
