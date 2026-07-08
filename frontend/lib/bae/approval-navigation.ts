import { ApprovalStatus } from "@/lib/bae/types/enums";

export type ApprovalsNavigationContext = {
  approvalStatus: string;
  topicStatus?: string;
};

/** Which Approvals tab to open from Content — follows topic + approval status. */
export function resolveApprovalsTab(ctx: ApprovalsNavigationContext): string {
  if (ctx.topicStatus === "APPROVAL_PENDING" || ctx.topicStatus === "REVIEW_PENDING") {
    return ApprovalStatus.PENDING;
  }
  if (ctx.topicStatus === "REVISION_REQUIRED") {
    return ApprovalStatus.REVISION_REQUIRED;
  }
  if (ctx.approvalStatus === ApprovalStatus.APPROVED) {
    return ApprovalStatus.APPROVED;
  }
  if (ctx.approvalStatus === ApprovalStatus.REVISION_REQUIRED) {
    return ApprovalStatus.REVISION_REQUIRED;
  }
  if (ctx.approvalStatus === ApprovalStatus.PENDING) {
    return ApprovalStatus.PENDING;
  }
  return ApprovalStatus.PENDING;
}

export function buildApprovalsHref(contentId: string, ctx: ApprovalsNavigationContext): string {
  const params = new URLSearchParams({
    highlight: contentId,
    status: resolveApprovalsTab(ctx)
  });
  return `/dashboard/bae/approvals?${params.toString()}`;
}

export function canLinkToApprovals(ctx: ApprovalsNavigationContext): boolean {
  if (ctx.topicStatus === "APPROVAL_PENDING" || ctx.topicStatus === "REVIEW_PENDING") return true;
  if (ctx.topicStatus === "REVISION_REQUIRED") return true;
  if (ctx.approvalStatus === ApprovalStatus.PENDING) return true;
  if (ctx.approvalStatus === ApprovalStatus.REVISION_REQUIRED) return true;
  if (ctx.approvalStatus === ApprovalStatus.APPROVED) return true;
  return false;
}
