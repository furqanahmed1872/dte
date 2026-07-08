const LIVE_TOPIC_STATUSES = new Set([
  'PUBLISHED',
  'SCHEDULED',
  'ANALYTICS_ACTIVE',
  'OPTIMIZATION_REVIEW',
]);

export type ApprovalDisplayContext = {
  topicStatus: string;
  recordStatus?: string | null;
  modifiedAfterApproval?: boolean;
};

/** Display status follows topic lifecycle — keep in sync with DB status. */
export function resolveDisplayApprovalStatus(ctx: ApprovalDisplayContext): string {
  const recordStatus = ctx.recordStatus ?? 'PENDING';

  if (ctx.topicStatus === 'APPROVAL_PENDING') {
    return 'PENDING';
  }

  if (ctx.topicStatus === 'REVISION_REQUIRED') {
    return 'REVISION_REQUIRED';
  }

  if (ctx.topicStatus === 'APPROVED') {
    return 'APPROVED';
  }

  if (
    LIVE_TOPIC_STATUSES.has(ctx.topicStatus) &&
    recordStatus === 'PENDING' &&
    !ctx.modifiedAfterApproval
  ) {
    return 'APPROVED';
  }

  if (ctx.topicStatus === 'REVIEW_PENDING' || ctx.topicStatus === 'DRAFTING') {
    return 'PENDING';
  }

  return recordStatus;
}
