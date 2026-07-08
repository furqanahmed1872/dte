/** BAE Architecture §6.3 — maps Topic.status to dashboard display label */
const TOPIC_STATUS_TO_DASHBOARD_LABEL: Record<string, string> = {
  NEW: 'New Topic',
  INTAKE: 'New Topic',
  RESEARCH_NEEDED: 'Research Needed',
  DRAFTING: 'Drafting',
  REVIEW_PENDING: 'Source Review',
  REVISION_REQUIRED: 'Draft Ready',
  APPROVAL_PENDING: 'CPA Review Pending',
  APPROVED: 'Approved',
  SCHEDULED: 'Scheduled',
  PUBLISHED: 'Published',
  ANALYTICS_ACTIVE: 'Analytics Active',
  OPTIMIZATION_REVIEW: 'Optimization Candidate',
  ARCHIVED: 'Archived',
  BLOCKED: 'Blocked/Error',
  ESCALATED: 'Blocked/Error',
  HOLD: 'Blocked/Error',
  ERROR: 'Blocked/Error',
};

export function toDashboardStatusLabel(status: string): string {
  return TOPIC_STATUS_TO_DASHBOARD_LABEL[status] ?? status;
}
