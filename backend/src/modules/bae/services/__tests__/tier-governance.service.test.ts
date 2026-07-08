import { describe, expect, test } from 'bun:test';
import { AppError } from '../../../../errors/app-error';
import { SourceTier, SupportSufficiency } from '../../models/enums';
import { TierGovernanceService } from '../tier-governance.service';

const gov = new TierGovernanceService();

const tier1Source = {
  businessKey: 'ASR-T1-001',
  sourceTier: SourceTier.T1,
  approvalState: 'APPROVED',
  freshnessStatus: 'CURRENT',
  primaryUrl: 'https://www.irs.gov',
};

const tier5Source = {
  businessKey: 'ASR-T5-001',
  sourceTier: SourceTier.T5,
  approvalState: 'APPROVED',
  freshnessStatus: 'CURRENT',
  primaryUrl: 'https://www.reuters.com',
};

const tier6Source = {
  businessKey: 'ASR-T6-001',
  sourceTier: SourceTier.T6,
  approvalState: 'APPROVED',
  freshnessStatus: 'CURRENT',
  primaryUrl: 'https://taxfoundation.org',
};

describe('TierGovernanceService', () => {
  test('DR-01 rejects unregistered source', () => {
    expect(() => gov.assertRegisteredSource({ businessKey: 'INVALID' })).toThrow(AppError);
  });

  test('DR-04 blocks Tier 5 tax conclusions', () => {
    expect(() =>
      gov.assertTierClaimUse(tier5Source, { claimType: 'TAX_CONCLUSION' }),
    ).toThrow(AppError);
  });

  test('DR-05 blocks Tier 6 publication reliance', () => {
    expect(() =>
      gov.assertTierClaimUse(tier6Source, { isPublicationPath: true, claimType: 'GENERAL' }),
    ).toThrow(AppError);
  });

  test('DR-08 blocks stale sources', () => {
    expect(() =>
      gov.assertFreshness({ ...tier1Source, freshnessStatus: 'STALE' }),
    ).toThrow(AppError);
  });

  test('DR-15 blocks unsupported on publication path', () => {
    expect(() =>
      gov.assertSupportSufficiency(SupportSufficiency.UNSUPPORTED, true),
    ).toThrow(AppError);
  });

  test('DR-06 blocks Tier 4 tax conclusions on publication path', () => {
    const tier4 = {
      businessKey: 'ASR-T4-001',
      sourceTier: SourceTier.T4,
      approvalState: 'APPROVED',
      freshnessStatus: 'CURRENT',
    };
    expect(() =>
      gov.assertTier4Verification(tier4, { claimType: 'TAX_CONCLUSION', isPublicationPath: true }),
    ).toThrow(AppError);
  });

  test('allows Tier 1 fetch when approved and fresh', () => {
    expect(() => gov.validateBeforeFetch(tier1Source)).not.toThrow();
  });
});
