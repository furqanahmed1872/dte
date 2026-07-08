// Source: BAE Architecture §6.1 #11 — Analytics / KPI

import type { AnalyticsQualityIssue, KpiMetric } from "../types/dashboard.types";
import { RiskLevel } from "../types/enums";

export const analyticsKpiFixture: KpiMetric[] = [
  {
    id: "fb000001-0000-0000-0000-000000000001",
    category: "CONTENT_REACH",
    metricName: "total_impressions",
    metricValue: 3842,
    metricSource: "PAP_BLOG",
    snapshotPeriod: "2025-W29"
  },
  {
    id: "fb000001-0000-0000-0000-000000000002",
    category: "LEAD_GENERATION",
    metricName: "leads_created",
    metricValue: 1,
    metricSource: "BAE_INTERNAL",
    snapshotPeriod: "2025-W29"
  },
  {
    id: "kpi-003",
    category: "ENGAGEMENT",
    metricName: "total_clicks",
    metricValue: 127,
    metricSource: "PAP_BLOG",
    snapshotPeriod: "2025-W29"
  },
  {
    id: "kpi-004",
    category: "AUTHORITY_GROWTH",
    metricName: "avg_authority_score",
    metricValue: 93.75,
    metricSource: "BAE_INTERNAL",
    snapshotPeriod: "2025-W29"
  },
  {
    id: "kpi-005",
    category: "SEO",
    metricName: "avg_seo_score",
    metricValue: 80.0,
    metricSource: "BAE_INTERNAL",
    snapshotPeriod: "2025-W29"
  },
  {
    id: "kpi-006",
    category: "CONVERSION",
    metricName: "click_to_lead_rate",
    metricValue: 0.79,
    metricSource: "BAE_INTERNAL",
    snapshotPeriod: "2025-W29"
  }
];

export const analyticsQualityIssuesFixture: AnalyticsQualityIssue[] = [
  {
    id: "qa-001",
    title: "Blog publish delay",
    severity: RiskLevel.LOW,
    description:
      "Website publish delayed 62 seconds due to API rate limit. Auto-retry succeeded."
  }
];
