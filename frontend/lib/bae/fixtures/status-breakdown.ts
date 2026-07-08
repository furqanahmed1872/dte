// Source: BAE Architecture §6.3 — Dashboard status breakdown
// Counts reflect seed topics + pipeline mock distribution

import type { StatusBreakdownItem } from "../types/dashboard.types";
import { DASHBOARD_STATUS_LABELS } from "../types/status-labels";

const counts: Record<string, number> = {
  "New Topic": 0,
  "Research Needed": 0,
  "Ready for Strategy": 0,
  Drafting: 1,
  "Draft Ready": 0,
  "Source Review": 0,
  "Pre-publish review": 0,
  "CPA Review Pending": 0,
  Approved: 0,
  Scheduled: 0,
  Published: 0,
  "Analytics Active": 1,
  "Optimization Candidate": 0,
  Archived: 0,
  Rejected: 0,
  "Blocked/Error": 1
};

export const statusBreakdownFixture: StatusBreakdownItem[] = DASHBOARD_STATUS_LABELS.map(
  (label) => ({
    label,
    count: counts[label] ?? 0
  })
);
