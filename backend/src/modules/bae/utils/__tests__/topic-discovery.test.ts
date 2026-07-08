import { describe, expect, test } from 'bun:test';
import { sampleSourcesPerTier, type DiscoverySourceRow } from '../topic-discovery-source-select';
import { parseTopicDiscoveryLlmResponse } from '../../services/topic-discovery.service';

function row(
  businessKey: string,
  tier: string,
  updatedAt: Date,
  primaryUrl?: string,
): DiscoverySourceRow {
  return {
    id: businessKey,
    businessKey,
    sourceName: `Source ${businessKey}`,
    sourceTier: tier,
    primaryUrl: primaryUrl ?? `https://example.com/${businessKey}`,
    updatedAt,
  };
}

describe('sampleSourcesPerTier', () => {
  test('picks up to 2 per tier and skips T7', () => {
    const now = new Date('2026-07-01');
    const older = new Date('2026-06-01');
    const sources = [
      row('ASR-T7-001', 'T7', now),
      row('ASR-T1-001', 'T1', now),
      row('ASR-T1-002', 'T1', older),
      row('ASR-T1-003', 'T1', new Date('2026-05-01')),
      row('ASR-T5-001', 'T5', now),
      row('ASR-T6-001', 'T6', now),
    ];

    const { selected, tiersScanned } = sampleSourcesPerTier(sources, {
      maxPerTier: 2,
      maxTotal: 14,
    });

    expect(tiersScanned).not.toContain('T7');
    expect(selected.some((s) => s.businessKey === 'ASR-T7-001')).toBe(false);
    expect(selected.filter((s) => s.sourceTier === 'T1').length).toBeLessThanOrEqual(2);
    expect(selected.map((s) => s.businessKey)).toContain('ASR-T1-001');
    expect(selected.map((s) => s.businessKey)).toContain('ASR-T5-001');
  });

  test('caps total sources at maxTotal', () => {
    const now = new Date('2026-07-01');
    const sources = Array.from({ length: 8 }, (_, i) =>
      row(`ASR-T${i}-001`, `T${i}`, now),
    );
    const { selected } = sampleSourcesPerTier(sources, { maxPerTier: 2, maxTotal: 5 });
    expect(selected.length).toBeLessThanOrEqual(5);
  });
});

describe('parseTopicDiscoveryLlmResponse', () => {
  test('parses valid LLM JSON suggestions', () => {
    const raw = JSON.stringify({
      suggestions: [
        {
          title: 'Year-end estimated tax planning checklist',
          summary: 'Practical planning themes for taxpayers and practitioners.',
          suggestedFormat: 'BLOG',
          categories: ['TAX_STATE'],
          whyNow: 'Approaching Q4 planning season',
          sourceRefs: [{ businessKey: 'ASR-T1-001', sourceName: 'IRS', tier: 'T1' }],
        },
        {
          title: 'Estimated tax workshop',
          summary: 'Educational webinar on quarterly payments.',
          suggestedFormat: 'WEBINAR',
          categories: ['TAX_FEDERAL'],
          sourceRefs: [],
        },
      ],
    });

    const suggestions = parseTopicDiscoveryLlmResponse(raw);
    expect(suggestions).toHaveLength(2);
    expect(suggestions[0]?.suggestedFormat).toBe('BLOG');
    expect(suggestions[1]?.suggestedFormat).toBe('WEBINAR');
  });

  test('returns empty array for invalid JSON', () => {
    expect(parseTopicDiscoveryLlmResponse('not json')).toEqual([]);
    expect(parseTopicDiscoveryLlmResponse('{"suggestions": [{"title": ""}]}')).toEqual([]);
  });
});
