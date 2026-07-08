// Source: BAE Architecture §6.1 #8 — Platform Packs (Stage 1: blog + webinar only)

import type { PlatformPackRow } from "../types/dashboard.types";
import { PlatformName } from "../types/enums";

export const platformPacksFixture: PlatformPackRow[] = [
  {
    id: "f4000001-0000-0000-0000-000000000001",
    contentTitle: "Mid-Year Tax Checkup: Are You On Track for 2025?",
    platform: PlatformName.BLOG,
    scheduleStatus: "SCHEDULED",
    publishStatus: "PUBLISHED",
    analyticsStatus: "ACTIVE",
    scheduledAt: "2025-07-14T08:00:00Z",
    publishedAt: "2025-07-14T08:00:45Z",
    platformUrl: "https://peachstatecpa.com/blog/mid-year-tax-checkup-2025"
  },
  {
    id: "f4000001-0000-0000-0000-000000000002",
    contentTitle: "New Georgia Income Tax Rate Change",
    platform: PlatformName.BLOG,
    scheduleStatus: "UNSCHEDULED",
    publishStatus: "DRAFT",
    analyticsStatus: "NOT_TRACKED"
  },
  {
    id: "f4000001-0000-0000-0000-000000000003",
    contentTitle: "Q3 Estimated Tax Reminder",
    platform: PlatformName.BLOG,
    scheduleStatus: "SCHEDULED",
    publishStatus: "SCHEDULED",
    analyticsStatus: "NOT_TRACKED",
    scheduledAt: "2025-07-28T14:00:00Z"
  },
  {
    id: "f4000001-0000-0000-0000-000000000004",
    contentTitle: "Year-End Tax Planning Webinar",
    platform: PlatformName.WEBINAR,
    scheduleStatus: "SCHEDULED",
    publishStatus: "SCHEDULED",
    analyticsStatus: "NOT_TRACKED",
    scheduledAt: "2025-11-15T18:00:00Z"
  }
];
