import { describe, expect, test } from 'bun:test';
import { findPassageInDraft, normalizePassageText } from '../section-passage-match';

const SAMPLE_BODY = `---
title: tax
excerpt: Summary
---

# tax

> **INTRO** — Lead for CPA review.

## Updates for 2026

Finally, staying informed about these updates can help taxpayers maximize their deductions and credits. By understanding the nuances of the new forms and schedules, taxpayers can better navigate their tax situations and potentially reduce their tax liabilities.

> **Source:** IRS Forms and Instructions (irs.gov) — "Forms, Instructions and Publications Search"

## Filing reminders

Taxpayers should review updated IRS guidance before filing.

> **Source:** IRS Tax Professionals — "guidance for tax pros"
`;

describe('section-passage-match', () => {
  test('exact markdown paste matches', () => {
    const needle =
      'Finally, staying informed about these updates can help taxpayers maximize their deductions';
    expect(findPassageInDraft(SAMPLE_BODY, needle)).toContain(needle);
  });

  test('CPA preview paste without source lines matches markdown block', () => {
    const fromPreview = `Finally, staying informed about these updates can help taxpayers maximize their deductions and credits. By understanding the nuances of the new forms and schedules, taxpayers can better navigate their tax situations and potentially reduce their tax liabilities.

Source: IRS Forms and Instructions · irs.gov
"Forms, Instructions and Publications Search"`;

    const match = findPassageInDraft(SAMPLE_BODY, fromPreview);
    expect(match).toContain('Finally, staying informed');
    expect(match).not.toContain('**Source:**');
  });

  test('normalize strips preview source chrome', () => {
    const norm = normalizePassageText('Paragraph one.\n\nSource: IRS · irs.gov\n"quote"');
    expect(norm).toBe('paragraph one. "quote"');
  });
});
