// Source: BAE Architecture §6.1 #4 — Content Queue

import type { ContentQueueRow } from "../types/dashboard.types";
import { ApprovalStatus, ContentType, RiskLevel } from "../types/enums";

export const contentQueueFixture: ContentQueueRow[] = [
  {
    id: "f3000001-0000-0000-0000-000000000001",
    title: "Mid-Year Tax Checkup: Are You On Track for 2025?",
    contentType: ContentType.BLOG,
    dashboardStatus: "Analytics Active",
    platformVersions: 3,
    approvalStatus: ApprovalStatus.APPROVED,
    riskLevel: RiskLevel.LOW,
    campaignName: "Q3 Tax Planning Authority Campaign",
    updatedAt: "2025-07-16T00:00:00Z"
  },
  {
    id: "f3000001-0000-0000-0000-000000000002",
    title: "New Georgia Income Tax Rate Change — What It Means for Your Business",
    contentType: ContentType.BLOG,
    dashboardStatus: "Drafting",
    platformVersions: 0,
    approvalStatus: ApprovalStatus.PENDING,
    riskLevel: RiskLevel.MODERATE,
    campaignName: "Q3 Tax Planning Authority Campaign",
    updatedAt: "2025-07-19T10:00:00Z"
  },
  {
    id: "f3000001-0000-0000-0000-000000000003",
    title: "Q3 Estimated Tax Deadline Reminder — LinkedIn Carousel",
    contentType: ContentType.SOCIAL,
    dashboardStatus: "CPA Review Pending",
    platformVersions: 2,
    approvalStatus: ApprovalStatus.UNDER_REVIEW,
    riskLevel: RiskLevel.LOW,
    campaignName: "Q3 Tax Planning Authority Campaign",
    updatedAt: "2025-07-20T08:30:00Z"
  }
];
