import type { SourceDetail, SourceIntelligenceRow } from "../types/dashboard.types";
import { FreshnessStatus, SourceReliabilityLevel } from "../types/enums";

export const sourceIntelligenceFixture: SourceIntelligenceRow[] = [
  {
    id: "d0000001-0000-0000-0000-000000000001",
    businessKey: "ASR-T1-003",
    sourceName: "IRS Publication 505 — Tax Withholding and Estimated Tax",
    sourceType: "IRS",
    sourceTier: "T1",
    approvalState: "APPROVED",
    reliability: SourceReliabilityLevel.PRIMARY,
    freshness: FreshnessStatus.CURRENT,
    jurisdiction: "FEDERAL",
    claimSupport: "Tax rule explanation and estimated tax guidance"
  },
  {
    id: "d0000001-0000-0000-0000-000000000002",
    businessKey: "ASR-T1-009",
    sourceName: "Georgia Department of Revenue — 2025 Individual Income Tax Guide",
    sourceType: "GOVERNMENT_ANNOUNCEMENT",
    sourceTier: "T1",
    approvalState: "APPROVED",
    reliability: SourceReliabilityLevel.PRIMARY,
    freshness: FreshnessStatus.CURRENT,
    jurisdiction: "GEORGIA",
    claimSupport: "Georgia state tax guidance and topic intake"
  },
  {
    id: "d0000001-0000-0000-0000-000000000003",
    businessKey: "ASR-T5-001",
    sourceName: "Reuters — Tax Policy Headlines",
    sourceType: "FINANCIAL_NEWS",
    sourceTier: "T5",
    approvalState: "APPROVED",
    reliability: SourceReliabilityLevel.MODERATE,
    freshness: FreshnessStatus.AGING,
    jurisdiction: "INTERNATIONAL",
    claimSupport: "Topic discovery only — cannot govern tax conclusions",
    riskNote: "Tier 5 — framing only, not final reliance"
  }
];

export function sourceDetailFixture(row: SourceIntelligenceRow): SourceDetail {
  return {
    ...row,
    primaryUrl: "https://www.irs.gov/publications/p505",
    permittedUse: row.claimSupport,
    prohibitedUse: "No client-specific conclusions without CPA review",
    lastCheckedAt: new Date().toISOString(),
    recentFetchLogs: []
  };
}
