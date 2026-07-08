import type { RegistryTableFilter, SourceIntelligenceRow } from "@/lib/bae/types/dashboard.types";

const STALE_FRESHNESS = new Set(["STALE", "REVIEW_REQUIRED", "AGING"]);
const PENDING_APPROVAL = new Set(["PROPOSED", "PENDING_APPROVAL", "DRAFT", "UNDER_REVIEW"]);

export const REGISTRY_FILTER_LABELS: Record<RegistryTableFilter, string> = {
  all: "All registry sources",
  approved: "Approved for use",
  "not-approved": "Not approved",
  stale: "Stale or needs review",
  "approval-queue": "Pending approval",
  "ges-citations": "Unsupported citations (evidence layer)",
  "runtime-audit": "Runtime audit"
};

export function applyRegistryFilter(
  rows: SourceIntelligenceRow[],
  filter: RegistryTableFilter
): SourceIntelligenceRow[] {
  switch (filter) {
    case "approved":
      return rows.filter((r) => r.approvalState === "APPROVED");
    case "not-approved":
      return rows.filter((r) => r.approvalState !== "APPROVED");
    case "stale":
      return rows.filter((r) => STALE_FRESHNESS.has(r.freshness));
    case "approval-queue":
      return rows.filter((r) => r.approvalState && PENDING_APPROVAL.has(r.approvalState));
    case "ges-citations":
      return [];
    case "runtime-audit":
      return rows;
    default:
      return rows;
  }
}
