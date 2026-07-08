// Source: BAE Architecture §6.1 — Executive Command View
// Aligned with backend/prisma/seed-bae.ts KPI snapshots and analytics events

import type { ExecutiveSummary } from "../types/dashboard.types";

export const executiveCommandFixture: ExecutiveSummary = {
  pendingApprovalsToday: 1,
  scheduledCount: 2,
  blockersCount: 1,
  performanceSummary: {
    totalImpressions: 3842,
    totalClicks: 127,
    leadsCreated: 1,
    snapshotPeriod: "2025-W29"
  },
  newLeadsCount: 1,
  newLeadsPeriodDays: 7
};
