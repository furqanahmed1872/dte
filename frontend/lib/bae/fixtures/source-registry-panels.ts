import type { RuntimeAuditData, SourceRegistryPanel } from "../types/dashboard.types";

export const sourceRegistryPanelsFixture: SourceRegistryPanel[] = [
  {
    id: "approved-sources",
    title: "Approved for use",
    count: 85,
    description: "Sources approved for registry use. Click to filter the table.",
    breakdown: [
      { label: "Approved", count: 85, filterKey: "approved" },
      { label: "Not approved", count: 1, filterKey: "not-approved" },
      { label: "Total registry", count: 86, filterKey: "all" }
    ],
    action: "filter-table"
  },
  {
    id: "source-freshness",
    title: "Source Freshness",
    count: 7,
    description: "Sources with stale, aging, or review-required URLs. Click to filter.",
    severity: "warning",
    breakdown: [{ label: "Needs review", count: 7, filterKey: "stale" }],
    action: "filter-table"
  },
  {
    id: "approval-queue",
    title: "Approval Queue",
    count: 0,
    description: "Sources and topics awaiting approval. Click to filter pending sources.",
    breakdown: [{ label: "Pending items", count: 0, filterKey: "approval-queue" }],
    action: "filter-table"
  },
  {
    id: "ges-reliance-warnings",
    title: "GES Reliance Warnings",
    count: 7,
    description: "Stale sources plus unsupported citations that may affect GES reliance.",
    severity: "warning",
    breakdown: [
      { label: "Stale sources", count: 7, filterKey: "stale" },
      { label: "Unsupported citations", count: 0, filterKey: "ges-citations" }
    ],
    action: "filter-table"
  },
  {
    id: "runtime-packet-audit",
    title: "Runtime Packet Audit",
    count: 2,
    description: "Agent fetch logs and unresolved runtime errors. Click to view details.",
    severity: "warning",
    breakdown: [
      { label: "Fetch logs", count: 2, filterKey: "runtime-audit" },
      { label: "Unresolved errors", count: 0, filterKey: "runtime-audit" }
    ],
    action: "open-audit-sheet"
  }
];

export const runtimeAuditFixture: RuntimeAuditData = {
  fetchLogs: [
    {
      id: "fixture-log-1",
      topicId: "fixture-topic",
      businessKey: "SFL-DEMO-001",
      fetchUrl: "https://www.irs.gov/newsroom",
      contentType: "HTML",
      excerptText: "Demo fetch excerpt from IRS newsroom.",
      fetchStatus: "SUCCESS",
      fetchedAt: new Date().toISOString(),
      httpStatus: 200
    }
  ],
  errors: [],
  breakdown: { fetchLogs: 2, unresolvedErrors: 0 }
};
