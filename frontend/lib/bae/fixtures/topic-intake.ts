// Source: BAE Architecture §6.1 #2 — Topic Intake

import type { TopicIntakeRow } from "../types/dashboard.types";
import { toDashboardStatusLabel } from "../types/status-labels";
import { TopicStatus } from "../types/enums";

export const topicIntakeFixture: TopicIntakeRow[] = [
  {
    id: "e0000001-0000-0000-0000-000000000001",
    title: "Mid-Year Tax Checkup: Are You On Track for 2025?",
    status: TopicStatus.ANALYTICS_ACTIVE,
    dashboardStatus: toDashboardStatusLabel(TopicStatus.ANALYTICS_ACTIVE),
    authorityScore: 92.5,
    seoScore: 78.0,
    urgencyScore: 88.0,
    sourceName: "IRS Publication 505 — Tax Withholding and Estimated Tax",
    campaignName: "Q3 Tax Planning Authority Campaign",
    createdAt: "2025-07-01T09:00:00Z"
  },
  {
    id: "e0000001-0000-0000-0000-000000000002",
    title: "New Georgia Income Tax Rate Change — What It Means for Your Business",
    status: TopicStatus.DRAFTING,
    dashboardStatus: toDashboardStatusLabel(TopicStatus.DRAFTING),
    authorityScore: 95.0,
    seoScore: 82.0,
    urgencyScore: 91.0,
    sourceName: "Georgia Department of Revenue — 2025 Individual Income Tax Guide",
    campaignName: "Q3 Tax Planning Authority Campaign",
    createdAt: "2025-07-08T11:30:00Z"
  },
  {
    id: "e0000001-0000-0000-0000-000000000003",
    title: "IRS Notice CP2000 — What Georgia Business Owners Should Know",
    status: TopicStatus.RESEARCH_NEEDED,
    dashboardStatus: toDashboardStatusLabel(TopicStatus.RESEARCH_NEEDED),
    authorityScore: 88.0,
    seoScore: 71.0,
    urgencyScore: 76.0,
    sourceName: "IRS Notice CP2000 Guidance",
    createdAt: "2025-07-18T14:00:00Z"
  }
];
