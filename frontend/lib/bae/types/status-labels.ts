/** BAE Architecture Stack §6.3 — Dashboard status display labels */

export const DASHBOARD_STATUS_LABELS = [
  "New Topic",
  "Research Needed",
  "Ready for Strategy",
  "Drafting",
  "Draft Ready",
  "Source Review",
  "Pre-publish review",
  "CPA Review Pending",
  "Approved",
  "Scheduled",
  "Published",
  "Analytics Active",
  "Optimization Candidate",
  "Archived",
  "Rejected",
  "Blocked/Error"
] as const;

export type DashboardStatusLabel = (typeof DASHBOARD_STATUS_LABELS)[number];

import type { TopicStatus } from "./enums";

/** Maps backend TopicStatus to §6.3 dashboard display label */
export const TOPIC_STATUS_TO_DASHBOARD_LABEL: Record<TopicStatus, DashboardStatusLabel> = {
  NEW: "New Topic",
  INTAKE: "New Topic",
  RESEARCH_NEEDED: "Research Needed",
  DRAFTING: "Drafting",
  REVIEW_PENDING: "Source Review",
  REVISION_REQUIRED: "Draft Ready",
  APPROVAL_PENDING: "CPA Review Pending",
  APPROVED: "Approved",
  SCHEDULED: "Scheduled",
  PUBLISHED: "Published",
  ANALYTICS_ACTIVE: "Analytics Active",
  OPTIMIZATION_REVIEW: "Optimization Candidate",
  ARCHIVED: "Archived",
  BLOCKED: "Blocked/Error",
  ESCALATED: "Blocked/Error",
  HOLD: "Blocked/Error",
  ERROR: "Blocked/Error"
};

export function toDashboardStatusLabel(status: TopicStatus): DashboardStatusLabel {
  return TOPIC_STATUS_TO_DASHBOARD_LABEL[status];
}
