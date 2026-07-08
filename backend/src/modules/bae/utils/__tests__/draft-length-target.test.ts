import { describe, expect, test } from 'bun:test';
import { computeDraftLengthProfile } from '../draft-length-target';

const baseInputs = {
  topicTitle: 'Quarterly estimated tax due dates',
  topicSummary: 'IRS reminder on Q2 estimated payments.',
  suggestedAngle: null,
  topicType: 'FINANCIAL_NEWS',
  topicCategories: ['TAX_FEDERAL'],
  sourceCount: 3,
  totalExcerptChars: 2200,
  avgExcerptChars: 730,
};

describe('draft-length-target', () => {
  test('report-style topic with rich evidence targets DETAILED depth', () => {
    const profile = computeDraftLengthProfile({
      topicTitle: 'Credit Income Report',
      topicSummary: '',
      suggestedAngle: null,
      topicType: 'GOVERNMENT_ANNOUNCEMENT',
      topicCategories: ['FINANCIAL_NEWS', 'ECONOMIC_DATA'],
      sourceCount: 6,
      totalExcerptChars: 19914,
      avgExcerptChars: 3319,
    });
    expect(profile.tier).toBe('DETAILED');
    expect(profile.minWords).toBe(650);
    expect(profile.insufficientEvidence).toBe(false);
  });

  test('complex explanatory topic with thin evidence → blocked', () => {
    const profile = computeDraftLengthProfile({
      topicTitle: 'Comprehensive guide to multi-state nexus compliance for SaaS companies',
      topicSummary:
        'A detailed walkthrough of how SaaS businesses should analyze state tax nexus, registration requirements, and ongoing compliance obligations across jurisdictions.',
      suggestedAngle: 'Framework for CPA review of nexus exposure',
      topicType: 'BLOG',
      topicCategories: ['TAX_FEDERAL', 'TAX_STATE'],
      sourceCount: 2,
      totalExcerptChars: 900,
      avgExcerptChars: 450,
    });
    expect(profile.insufficientEvidence).toBe(true);
    expect(profile.evidenceNote).toMatch(/Fetch more sources/);
  });

  test('complex topic with rich evidence → DETAILED or COMPREHENSIVE', () => {
    const profile = computeDraftLengthProfile({
      topicTitle: 'Understanding federal estimated tax compliance requirements',
      topicSummary:
        'How business owners and CPAs should plan estimated payments, safe harbor rules, and penalty exposure throughout the tax year.',
      suggestedAngle: 'Practical planning guide grounded in IRS and Treasury sources',
      topicType: 'EDUCATIONAL',
      topicCategories: ['TAX_FEDERAL', 'ACCOUNTING_STANDARDS'],
      sourceCount: 6,
      totalExcerptChars: 12000,
      avgExcerptChars: 2000,
    });
    expect(['DETAILED', 'COMPREHENSIVE']).toContain(profile.tier);
    expect(profile.minWords).toBeGreaterThanOrEqual(650);
    expect(profile.insufficientEvidence).toBe(false);
  });

  test('softAcceptMinWords allows near-miss STANDARD drafts', async () => {
    const { softAcceptMinWords } = await import('../draft-length-target');
    expect(softAcceptMinWords(450)).toBe(382);
    expect(softAcceptMinWords(280)).toBe(280);
  });
});
