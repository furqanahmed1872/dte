import { describe, expect, test } from 'bun:test';
import {
  attachSourceRefComment,
  buildBlockAttributions,
  enrichSourceLinesWithRefs,
  findFragmentHighlight,
} from '../block-attribution';
import type { ExcerptBinding } from '../../models/block-attribution.types';

const bindings: ExcerptBinding[] = [
  {
    sourceRef: 'S1',
    fetchLogId: 'log-1',
    businessKey: 'ASR-T1-001',
    sourceName: 'Internal Revenue Service',
    pageUrl: 'https://www.irs.gov/publications/p505',
    text:
      'Estimated tax is the method used to pay tax on income not subject to withholding. ' +
      'This includes income from self-employment, interest, dividends, and rent.',
  },
];

describe('block-attribution', () => {
  test('findFragmentHighlight locates exact phrase', () => {
    const excerpt = bindings[0]!.text;
    const { start, end } = findFragmentHighlight('Estimated tax is the method used', excerpt);
    expect(excerpt.slice(start, end).toLowerCase()).toContain('estimated tax');
  });

  test('buildBlockAttributions links paragraph to fetch log', () => {
    const md = `---
title: Test
excerpt: Test
slug: test
---

# Test

> **INTRO** — Lead sentence.

Paragraph about estimated tax deadlines.

> **Source:** Internal Revenue Service | https://www.irs.gov/publications/p505 — "Estimated tax is the method used" <!--bae:S1-->
`;
    const attrs = buildBlockAttributions(md, bindings);
    expect(attrs.length).toBeGreaterThan(0);
    expect(attrs[0]!.fetchLogId).toBe('log-1');
    expect(attrs[0]!.sourceName).toBe('Internal Revenue Service');
    expect(attrs[0]!.excerptHighlightStart).toBeGreaterThanOrEqual(0);
  });

  test('enrichSourceLinesWithRefs adds machine refs', () => {
    const body = `Some paragraph.

> **Source:** Internal Revenue Service | https://www.irs.gov/publications/p505 — "Estimated tax is the method used"`;
    const enriched = enrichSourceLinesWithRefs(body, bindings);
    expect(enriched).toContain('<!--bae:S1-->');
  });

  test('attachSourceRefComment is idempotent', () => {
    const line = '> **Source:** Test — "quote"';
    const once = attachSourceRefComment(line, 'S1');
    const twice = attachSourceRefComment(once, 'S1');
    expect(once).toBe(twice);
  });
});
