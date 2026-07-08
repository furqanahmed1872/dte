import { ApprovalStatus } from "@/lib/bae/types/enums";
import { formatEnumLabel, formatPublishPlatformName } from "@/lib/bae/format";

/** Plain-language labels for the Approvals UI */
export function approvalStatusLabel(status: string): string {
  switch (status) {
    case ApprovalStatus.PENDING:
      return "Needs your review";
    case ApprovalStatus.APPROVED:
      return "Approved";
    case ApprovalStatus.REJECTED:
      return "Not approved";
    case ApprovalStatus.REVISION_REQUIRED:
      return "Sent back for edits";
    case ApprovalStatus.HOLD:
      return "On hold";
    case ApprovalStatus.ESCALATED:
      return "Needs senior review";
    case ApprovalStatus.UNDER_REVIEW:
      return "Being reviewed";
    default:
      return formatEnumLabel(status);
  }
}

export function riskLevelLabel(level: string): string {
  switch (level) {
    case "LOW":
      return "Low — safe to share";
    case "MODERATE":
      return "Moderate — read carefully";
    case "HIGH":
      return "High — extra care needed";
    case "CRITICAL":
      return "Critical — review every line";
    case "ESCALATION_REQUIRED":
      return "Must be checked by a senior reviewer";
    default:
      return formatEnumLabel(level);
  }
}

export function approvalListSubtitle(platform: string): string {
  return formatPublishPlatformName(platform);
}

export function approvalDetailSubtitle(
  platform: string,
  submittedAt: string,
  versionNumber: number
): string {
  const sent = new Date(submittedAt).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric"
  });
  return `${formatPublishPlatformName(platform)} · sent ${sent} · version ${versionNumber}`;
}

/** Plain-language versions of approval gate messages shown in the UI */
export function approvalGateReason(reason: string | undefined): string | undefined {
  if (!reason) return reason;
  const map: Record<string, string> = {
    "Rejected items must re-enter via content queue.":
      "This was rejected. Edit it in Content first.",
    "Only pending items can be approved.": "This article is not waiting for review anymore.",
    "Evidence packet required before approval.":
      "Source paperwork is missing. Ask the team to attach it first.",
    "Resolve blocked claims first.":
      "Some facts are not backed up yet. Check the Check it tab.",
    "Stale source must be refreshed before approval.":
      "A source is out of date. Refresh sources before approving.",
    "Acknowledge or resolve voice check flags before approving.":
      "Review the wording flags on the Check it tab first.",
    "Confidentiality flag must be resolved before approving.":
      "A privacy concern must be cleared on the Check it tab first.",
    "This article is already on the website. Open Content to edit it.":
      "This is already on the website. Edit it from the Content page instead."
  };
  return map[reason] ?? reason;
}
