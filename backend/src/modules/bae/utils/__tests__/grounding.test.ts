import { describe, expect, test } from 'bun:test';
import { isGenericLandingExcerpt, isUsableExcerpt } from '../excerpt';
import { scoreDraftGrounding } from '../grounding';

describe('excerpt landing detection', () => {
  test('rejects IRS newsroom search UI', () => {
    const text =
      'Newsroom Search Search Keywords Filter by year News Release News Release News Release News Release';
    expect(isGenericLandingExcerpt(text, 'https://www.irs.gov/newsroom')).toBe(true);
    expect(isUsableExcerpt(text, 'https://www.irs.gov/newsroom')).toBe(false);
  });

  test('accepts substantive article text', () => {
    const text =
      'Estimated tax is the method used to pay tax on income that is not subject to withholding. ' +
      'This includes income from self-employment, interest, dividends, alimony, rent, and gains from the sale of assets.';
    expect(isUsableExcerpt(text, 'https://www.irs.gov/publications/p505')).toBe(true);
  });
});

describe('scoreDraftGrounding', () => {
  test('scores grounded fragments', () => {
    const excerpt =
      'Estimated tax is the method used to pay tax on income not subject to withholding including self-employment income.';
    const draft = `
> **Source:** Internal Revenue Service — "Estimated tax is the method used to pay tax"
> **Source:** Internal Revenue Service — "invented filler phrase not in sources"
`;
    const result = scoreDraftGrounding(draft, [excerpt]);
    expect(result.total).toBe(2);
    expect(result.grounded).toBe(1);
    expect(result.pct).toBe(50);
  });
});
