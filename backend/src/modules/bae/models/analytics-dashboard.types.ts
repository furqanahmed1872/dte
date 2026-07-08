export type KpiMetricDto = {
  id: string;
  category: string;
  metricName: string;
  metricValue: number;
  metricSource: string;
  snapshotPeriod: string;
};

export type AnalyticsQualityIssueDto = {
  id: string;
  title: string;
  severity: string;
  description: string;
};

export type ArticlePerformanceDto = {
  contentId: string;
  contentTitle: string;
  platformSource: string;
  impressions: number;
  clicks: number;
  clickThroughRate: number;
};

export type AnalyticsDashboardDto = {
  kpis: KpiMetricDto[];
  qualityIssues: AnalyticsQualityIssueDto[];
  articleBreakdown: ArticlePerformanceDto[];
};

export type ExecutivePerformanceSummaryDto = {
  totalImpressions: number;
  totalClicks: number;
  leadsCreated: number;
  snapshotPeriod: string;
};

export type ExecutiveSummaryDto = {
  pendingApprovalsToday: number;
  scheduledCount: number;
  blockersCount: number;
  performanceSummary: ExecutivePerformanceSummaryDto;
  newLeadsCount: number;
  newLeadsPeriodDays: number;
};

export type QuickQueueItemDto = {
  id: string;
  title: string;
  status: string;
  assignee?: string;
  updatedAt: string;
  href?: string;
};

export type ExecutiveQueuesDto = {
  approvalPending: QuickQueueItemDto[];
  blocked: QuickQueueItemDto[];
  newLeads: QuickQueueItemDto[];
};
