// Source: BAE Architecture §6.1 #7 — Publishing Calendar (Stage 1: blog + webinar only)

import type { CalendarEvent } from "../types/dashboard.types";
import { PlatformName } from "../types/enums";

export const publishingCalendarFixture: CalendarEvent[] = [
  {
    id: "f4000001-0000-0000-0000-000000000003",
    title: "Mid-Year Tax Checkup — Blog",
    platform: PlatformName.BLOG,
    campaignName: "Q3 Tax Planning Authority Campaign",
    scheduledAt: "2025-07-14T08:00:00Z",
    publishStatus: "PUBLISHED",
    dashboardStatus: "Published"
  },
  {
    id: "f4000001-0000-0000-0000-000000000004",
    title: "Georgia Tax Rate Change — Blog Draft",
    platform: PlatformName.BLOG,
    campaignName: "Q3 Tax Planning Authority Campaign",
    scheduledAt: "2025-07-25T08:00:00Z",
    publishStatus: "DRAFT",
    dashboardStatus: "Scheduled"
  },
  {
    id: "f4000001-0000-0000-0000-000000000005",
    title: "Q3 Estimated Tax Reminder — Blog",
    platform: PlatformName.BLOG,
    campaignName: "Q3 Tax Planning Authority Campaign",
    scheduledAt: "2025-07-28T14:00:00Z",
    publishStatus: "SCHEDULED",
    dashboardStatus: "Scheduled"
  },
  {
    id: "f4000001-0000-0000-0000-000000000006",
    title: "Year-End Tax Planning Webinar",
    platform: PlatformName.WEBINAR,
    campaignName: "Q4 Authority Campaign",
    scheduledAt: "2025-11-15T18:00:00Z",
    publishStatus: "SCHEDULED",
    dashboardStatus: "Scheduled"
  }
];
