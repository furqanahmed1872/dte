import type { ApprovalIssue, ScreenIssue } from "../types/dashboard.types";
import { ApprovalIssueType } from "../types/enums";

export const screenIssuesFixture: ScreenIssue[] = [
  {
    id: "web-issue-001",
    context: "web",
    title: "Georgia Tax Checklist — missing CTA assignment",
    description: "Landing page is in Drafting with no CTA label or destination route.",
    actionNeeded: "Assign CTA and route through Routing & CTA before publish.",
    itemId: "web-004"
  },
  {
    id: "web-issue-002",
    context: "web",
    title: "Proof Before Automation — zero internal links",
    description: "Published page has no internal links to sibling cluster content.",
    actionNeeded: "Add internal links to georgia-small-business-tax cluster pages.",
    itemId: "web-003"
  },
  {
    id: "crm-issue-001",
    context: "crm",
    title: "David Chen — follow-up owner not assigned",
    description: "Captured lead has no follow-up owner after 48 hours.",
    actionNeeded: "Assign follow-up owner and move to Follow-Up Needed if appropriate.",
    itemId: "f8000001-0000-0000-0000-000000000002"
  },
  {
    id: "crm-issue-002",
    context: "crm",
    title: "Sandra Mitchell — consultation outcome pending",
    description: "Consultation is booked but pre-call notes are incomplete.",
    actionNeeded: "Complete service interest notes before consultation date.",
    itemId: "f8000001-0000-0000-0000-000000000001"
  }
];

export function mapScreenIssuesToApprovalIssues(issues: ScreenIssue[]): ApprovalIssue[] {
  return issues.map((issue) => ({
    workPacketId: issue.id,
    title: issue.title,
    issueType: ApprovalIssueType.MISSING_EVIDENCE,
    description: issue.description,
    actionNeeded: issue.actionNeeded,
    itemId: issue.itemId
  }));
}
