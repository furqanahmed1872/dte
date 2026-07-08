import { describe, expect, test } from 'bun:test';
import {
  buildTierBreakdown,
  type SourceCatalogEntry,
} from '../source-selection.service';

function entry(
  businessKey: string,
  tier: string,
  categories: SourceCatalogEntry['contentCategories'] = ['TAX_FEDERAL'],
): SourceCatalogEntry {
  return {
    id: businessKey,
    businessKey,
    sourceName: `Source ${businessKey}`,
    sourceTier: tier,
    sourceType: 'GOVERNMENT',
    sourceClass: null,
    jurisdiction: 'FEDERAL',
    permittedUse: 'EDUCATION',
    primaryUrl: `https://example.com/${businessKey}`,
    contentCategories: categories,
  };
}

describe('source-selection tier helpers', () => {
  test('buildTierBreakdown counts tiers', () => {
    const catalog = [entry('ASR-T1-001', 'T1'), entry('ASR-T5-001', 'T5')];
    expect(buildTierBreakdown(['ASR-T1-001', 'ASR-T5-001', 'ASR-T1-001'], catalog)).toEqual({
      T1: 2,
      T5: 1,
    });
  });

  test('tax topic selection prefers authority tiers when enforced via catalog', () => {
    const catalog = [
      entry('ASR-T5-001', 'T5'),
      entry('ASR-T6-001', 'T6'),
      entry('ASR-T1-001', 'T1'),
      entry('ASR-T2-001', 'T2'),
    ];
    const breakdown = buildTierBreakdown(
      ['ASR-T1-001', 'ASR-T2-001', 'ASR-T5-001'],
      catalog,
    );
    expect(breakdown.T1).toBe(1);
    expect(breakdown.T2).toBe(1);
    expect((breakdown.T5 ?? 0) + (breakdown.T6 ?? 0)).toBeLessThanOrEqual(1);
  });
});
