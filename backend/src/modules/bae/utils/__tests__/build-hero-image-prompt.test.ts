import { describe, expect, test } from 'bun:test';

import { buildHeroImagePrompt } from '../build-hero-image-prompt';

describe('buildHeroImagePrompt', () => {
  test('includes quoted title as primary subject', () => {
    const prompt = buildHeroImagePrompt({
      contentTitle: 'Debit Report',
      topicSummary: 'How debit reporting affects small business accounting compliance.',
      category: 'Accounting standards',
      topicCategories: ['ACCOUNTING_STANDARDS'],
    });

    expect(prompt).toContain('"Debit Report"');
    expect(prompt).toContain('debit reporting');
    expect(prompt).toContain('Accounting');
  });

  test('falls back for minimal topic context without empty sections', () => {
    const prompt = buildHeroImagePrompt({
      contentTitle: 'Quarterly Close Checklist',
    });

    expect(prompt).toContain('"Quarterly Close Checklist"');
    expect(prompt).toContain('4:3');
    expect(prompt).toMatch(/Photorealistic/i);
    expect(prompt.length).toBeGreaterThan(80);
  });

  test('uses category label from topic categories when category omitted', () => {
    const prompt = buildHeroImagePrompt({
      contentTitle: 'State Tax Updates',
      topicCategories: ['TAX_STATE', 'TAX_FEDERAL'],
    });

    expect(prompt).toContain('Tax (State)');
    expect(prompt).toContain('Tax (Federal)');
  });
});
