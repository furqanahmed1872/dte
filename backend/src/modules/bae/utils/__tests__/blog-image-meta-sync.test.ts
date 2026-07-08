import { describe, expect, test } from 'bun:test';
import { ensureMinimumBlogImageMetas } from '../blog-image-meta-sync';

const BODY = `---
title: Credit and Income Tax Report
excerpt: Test excerpt
---

# Credit and Income Tax Report

> **INTRO** — Overview paragraph here.

## Eligibility for the EITC

Paragraph about eligibility.

## Implications for Tax Professionals

Paragraph about professionals.

## Planning Considerations

Paragraph about planning.
`;

describe('ensureMinimumBlogImageMetas', () => {
  test('synthesizes hero, banner, and three body rows when LLM omits metadata (legacy default)', () => {
    const rows = ensureMinimumBlogImageMetas(BODY, []);
    expect(rows.length).toBeGreaterThanOrEqual(5);
    expect(rows.find((row) => row.placementKey === 'hero')).toBeTruthy();
    expect(rows.find((row) => row.placementKey === 'banner')).toBeTruthy();
    expect(rows.filter((row) => row.placementKey !== 'hero' && row.placementKey !== 'banner').length).toBe(3);
  });

  test('caps body images to one for BRIEF tier', () => {
    const rows = ensureMinimumBlogImageMetas(BODY, [], { lengthTier: 'BRIEF' });
    const body = rows.filter((row) => row.placementKey !== 'hero' && row.placementKey !== 'banner');
    expect(body.length).toBe(1);
    expect(rows.length).toBe(3);
  });

  test('caps body images to two for STANDARD tier', () => {
    const rows = ensureMinimumBlogImageMetas(BODY, [], { lengthTier: 'STANDARD' });
    const body = rows.filter((row) => row.placementKey !== 'hero' && row.placementKey !== 'banner');
    expect(body.length).toBe(2);
    expect(rows.length).toBe(4);
  });

  test('sanitizes chart-like alt text on placeholders', () => {
    const rows = ensureMinimumBlogImageMetas(
      BODY,
      [
        {
          imageUrl: 'https://cdn.example.com/x.jpg',
          altText: 'Chart showing EITC eligibility criteria',
          tags: [],
          placementKey: 'After section: Eligibility for the EITC',
          sectionHeading: 'Eligibility for the EITC',
          sortOrder: 2,
        },
      ],
      { lengthTier: 'BRIEF' },
    );
    const body = rows.find((row) => row.sectionHeading === 'Eligibility for the EITC');
    expect(body?.altText).not.toMatch(/chart/i);
    expect(body?.altText).toMatch(/Eligibility for the EITC/i);
  });
});
