import { ForbiddenError, ValidationError } from '../../../errors/app-error';
import {
  FetchStatus,
  RegistryApprovalState,
  SourceTier,
  SupportSufficiency,
} from '../models/enums';

export type GovernanceSource = {
  businessKey?: string | null;
  sourceTier?: string | null;
  approvalState?: string | null;
  freshnessStatus?: string | null;
  primaryUrl?: string | null;
  sourceUrl?: string | null;
};

export type GovernanceCitation = {
  authoritySourceId: string;
  supportSufficiency: string;
  sourceExcerptSummary?: string;
};

export type GovernanceContext = {
  claimType?: 'TAX_CONCLUSION' | 'TOPIC_CANDIDATE' | 'FRAMING' | 'GENERAL';
  isPublicationPath?: boolean;
};

export class TierGovernanceService {
  /** DR-01 — registry required */
  assertRegisteredSource(source: GovernanceSource): void {
    if (!source.businessKey?.startsWith('ASR-')) {
      throw new ValidationError('DR-01: Source must be registered with ASR business key');
    }
  }

  /** DR-02 — tier before workflow */
  assertTierAssigned(source: GovernanceSource): void {
    if (!source.sourceTier) {
      throw new ValidationError('DR-02: Source tier must be assigned before workflow');
    }
  }

  /** DR-01 + approved state for fetch */
  assertApprovedForFetch(source: GovernanceSource): void {
    this.assertRegisteredSource(source);
    this.assertTierAssigned(source);
    const state = source.approvalState ?? RegistryApprovalState.PROPOSED;
    if (state !== RegistryApprovalState.APPROVED && state !== RegistryApprovalState.RESTRICTED) {
      throw new ForbiddenError(`DR-01: Source ${source.businessKey} is not approved for fetch`);
    }
    const url = source.primaryUrl ?? source.sourceUrl;
    if (!url) {
      throw new ValidationError('DR-01: Approved source must have a URL');
    }
  }

  /** DR-08 / DR-14 — freshness */
  assertFreshness(source: GovernanceSource, allowStaleOverride = false): void {
    if (source.freshnessStatus === 'STALE' && !allowStaleOverride) {
      throw new ForbiddenError('DR-08: Source is stale — recheck required before use');
    }
    if (source.freshnessStatus === 'REVIEW_REQUIRED' && !allowStaleOverride) {
      throw new ForbiddenError('DR-14: Source requires freshness review');
    }
  }

  /** DR-04 — news cannot govern tax conclusions */
  assertTierClaimUse(source: GovernanceSource, context: GovernanceContext): void {
    const tier = source.sourceTier;
    if (!tier) return;

    if (tier === SourceTier.T5 && context.claimType === 'TAX_CONCLUSION') {
      throw new ForbiddenError('DR-04: Tier 5 news sources cannot support tax conclusions');
    }

    if (tier === SourceTier.T6 && context.claimType === 'TAX_CONCLUSION') {
      throw new ForbiddenError('DR-05: Tier 6 thought leadership cannot govern tax conclusions');
    }

    if (tier === SourceTier.T6 && context.isPublicationPath && context.claimType === 'FRAMING') {
      // framing allowed
      return;
    }

    if (tier === SourceTier.T6 && context.isPublicationPath) {
      throw new ForbiddenError('DR-05: Tier 6 cannot be final reliance on publication path');
    }
  }

  /** DR-06 — Tier 4 technical research needs Tier 1/2 verification for governing claims */
  assertTier4Verification(source: GovernanceSource, context: GovernanceContext = {}): void {
    if (source.sourceTier !== SourceTier.T4) return;
    if (context.claimType === 'TAX_CONCLUSION' || context.isPublicationPath) {
      throw new ForbiddenError(
        'DR-06: Tier 4 sources require Tier 1/2 verification before tax conclusions or publication',
      );
    }
  }

  /** DR-03 — citation must link source */
  assertCitationSupport(citation: GovernanceCitation): void {
    if (!citation.authoritySourceId) {
      throw new ValidationError('DR-03: Citation must link an authority source');
    }
    if (!citation.sourceExcerptSummary?.trim()) {
      throw new ValidationError('DR-03: Citation must include source excerpt summary');
    }
  }

  /** DR-15 — unsupported claims blocked */
  assertSupportSufficiency(sufficiency: string, isPublicationPath = false): void {
    if (!isPublicationPath) return;
    if (
      sufficiency === SupportSufficiency.UNSUPPORTED ||
      sufficiency === SupportSufficiency.REQUIRES_REWRITE
    ) {
      throw new ForbiddenError('DR-15: Unsupported claims blocked on publication path');
    }
  }

  /** BAE blog intake — Tier 0 client portals cannot ground public content */
  assertEligibleForBlogIntake(source: GovernanceSource): void {
    this.assertRegisteredSource(source);
    if (source.sourceTier === SourceTier.T0) {
      throw new ValidationError(
        'Tier 0 sources are client evidence portals (login/transcript tools), not blog content sources. Use Tier 1+ authority (e.g. ASR-T1-003 IRS Forms).',
      );
    }
    const url = source.primaryUrl ?? source.sourceUrl ?? '';
    if (url.startsWith('internal://')) {
      throw new ValidationError('Internal-only sources cannot be used for BAE blog topics.');
    }
  }

  /** Combined pre-fetch gate */
  validateBeforeFetch(source: GovernanceSource, allowStaleOverride = false): void {
    this.assertApprovedForFetch(source);
    this.assertFreshness(source, allowStaleOverride);
    this.assertTier4Verification(source);
  }

  /** Combined pre-citation gate */
  validateBeforeCitation(
    source: GovernanceSource,
    citation: GovernanceCitation,
    context: GovernanceContext = {},
  ): void {
    this.assertRegisteredSource(source);
    this.assertTierAssigned(source);
    this.assertCitationSupport(citation);
    this.assertTierClaimUse(source, context);
    this.assertSupportSufficiency(citation.supportSufficiency, context.isPublicationPath);
  }
}

export const tierGovernanceService = new TierGovernanceService();

/** Map fetch failure to governance classification */
export function classifyFetchBlock(reason: string): FetchStatus {
  if (reason.includes('DR-')) return FetchStatus.BLOCKED;
  return FetchStatus.FAILED;
}
