import { describe, expect, test } from 'bun:test';
import {
  buildTierGroupedDiscoveryContext,
  enrichSuggestionSourceRefs,
} from '../topic-discovery-context';
import type { RegistryExcerpt } from '../../models/topic-discovery.schema';

const excerpts: RegistryExcerpt[] = [
  {
    sourceId: '1',
    businessKey: 'ASR-T1-001',
    sourceName: 'IRS Newsroom',
    tier: 'T1',
    fetchUrl: 'https://irs.gov/news',
    excerpt: 'Estimated tax payments deadline approaching for small businesses and corporations.',
  },
  {
    sourceId: '2',
    businessKey: 'ASR-T5-001',
    sourceName: 'Bloomberg Tax',
    tier: 'T5',
    fetchUrl: 'https://news.bloombergtax.com',
    excerpt: 'Congress debates extenders package affecting pass-through entity deductions.',
  },
];

describe('buildTierGroupedDiscoveryContext', () => {
  test('groups excerpts under tier headings', () => {
    const text = buildTierGroupedDiscoveryContext(excerpts, ['T1', 'T5']);
    expect(text).toContain('### T1');
    expect(text).toContain('ASR-T1-001');
    expect(text).toContain('### T5');
    expect(text.toLowerCase()).toContain('estimated tax');
  });
});

describe('enrichSuggestionSourceRefs', () => {
  test('adds best-matching source when LLM omits refs', () => {
    const out = enrichSuggestionSourceRefs(
      [
        {
          title: 'Estimated tax planning for LLCs',
          summary: 'Quarterly payment obligations for small businesses.',
          suggestedFormat: 'BLOG',
          categories: ['TAX_FEDERAL'],
          sourceRefs: [],
        },
      ],
      excerpts,
    );
    expect(out[0]?.sourceRefs[0]?.businessKey).toBe('ASR-T1-001');
  });
});
