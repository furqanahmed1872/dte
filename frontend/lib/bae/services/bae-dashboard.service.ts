import { apiClient } from "@/lib/api/client";
import { BAE_ENDPOINTS } from "@/lib/api/endpoints";
import { LEAD_RECENCY_DAYS } from "@/lib/leads/lead.utils";
import { executiveCommandFixture } from "../fixtures/executive-command";
import { statusBreakdownFixture } from "../fixtures/status-breakdown";
import { sourceRegistryPanelsFixture, runtimeAuditFixture } from "../fixtures/source-registry-panels";
import { topicIntakeFixture } from "../fixtures/topic-intake";
import { contentQueueFixture } from "../fixtures/content-queue";
import { webAssetsFixture } from "../fixtures/web-assets";
import { crmAttributionFixture } from "../fixtures/crm-attribution";
import { screenIssuesFixture } from "../fixtures/screen-issues";
import {
  analyticsKpiFixture,
  analyticsQualityIssuesFixture
} from "../fixtures/analytics-kpi";
import { mediaAssetsFixture } from "../fixtures/media-assets";
import {
  governanceRolesFixture,
  governanceSettingsFixture
} from "../fixtures/governance-settings";
import { sourceDetailFixture, sourceIntelligenceFixture } from "../fixtures/source-intelligence";
import { tierDistributionFixture } from "../fixtures/tier-distribution";
import { executiveQueuesFixture } from "../fixtures/executive-queues";
import type {
  ArticlePerformanceRow,
  AnalyticsQualityIssue,
  CrmAttributionRow,
  ExecutiveQueues,
  ExecutiveSummary,
  GovernanceRole,
  GovernanceSetting,
  KpiMetric,
  MediaAssetRow,
  RuntimeAuditData,
  ScreenIssue,
  ScreenIssueContext,
  SourceDetail,
  SourceIntelligenceRow,
  SourceRegistryPanel,
  StatusBreakdownItem,
  TopicIntakeRow,
  WebAssetRow
} from "../types/dashboard.types";
import { type LeadStatus } from "../types/enums";
import { DASHBOARD_STATUS_LABELS, type DashboardStatusLabel } from "../types/status-labels";
import { baeApprovalService } from "./bae-approval.service";
import { baePlatformPackService } from "./bae-platform-pack.service";

const USE_FIXTURES = process.env.NEXT_PUBLIC_BAE_USE_FIXTURES === "true";

const EMPTY_RUNTIME_AUDIT: RuntimeAuditData = {
  fetchLogs: [],
  errors: [],
  breakdown: { fetchLogs: 0, unresolvedErrors: 0 }
};

type ApiListResponse<T> = { success: boolean; data: T };

type AnalyticsDashboardPayload = {
  kpis: KpiMetric[];
  qualityIssues: AnalyticsQualityIssue[];
  articleBreakdown: ArticlePerformanceRow[];
};

const EMPTY_EXECUTIVE_SUMMARY: ExecutiveSummary = {
  pendingApprovalsToday: 0,
  scheduledCount: 0,
  blockersCount: 0,
  performanceSummary: {
    totalImpressions: 0,
    totalClicks: 0,
    leadsCreated: 0,
    snapshotPeriod: ""
  },
  newLeadsCount: 0,
  newLeadsPeriodDays: LEAD_RECENCY_DAYS
};

const EMPTY_EXECUTIVE_QUEUES: ExecutiveQueues = {
  approvalPending: [],
  blocked: [],
  newLeads: []
};

const EMPTY_ANALYTICS_DASHBOARD: AnalyticsDashboardPayload = {
  kpis: [],
  qualityIssues: [],
  articleBreakdown: []
};

async function fetchBae<T>(endpoint: string, fixture: () => T, empty: T): Promise<T> {
  if (USE_FIXTURES) return fixture();
  try {
    const response = await apiClient.get<ApiListResponse<T>>(endpoint);
    return response.data;
  } catch {
    return empty;
  }
}

async function loadTopics(): Promise<TopicIntakeRow[]> {
  return fetchBae(BAE_ENDPOINTS.DASHBOARD_TOPICS, () => topicIntakeFixture, []);
}

function buildStatusBreakdown(topics: TopicIntakeRow[]): StatusBreakdownItem[] {
  const counts = Object.fromEntries(DASHBOARD_STATUS_LABELS.map((label) => [label, 0])) as Record<
    DashboardStatusLabel,
    number
  >;

  for (const topic of topics) {
    counts[topic.dashboardStatus] = (counts[topic.dashboardStatus] ?? 0) + 1;
  }

  return DASHBOARD_STATUS_LABELS.map((label) => ({
    label,
    count: counts[label] ?? 0
  }));
}

async function buildExecutiveSummary(): Promise<ExecutiveSummary> {
  return fetchBae(
    BAE_ENDPOINTS.DASHBOARD_EXECUTIVE,
    () => executiveCommandFixture,
    EMPTY_EXECUTIVE_SUMMARY
  );
}

async function buildExecutiveQueues(): Promise<ExecutiveQueues> {
  return fetchBae(
    BAE_ENDPOINTS.DASHBOARD_QUEUES,
    () => executiveQueuesFixture,
    EMPTY_EXECUTIVE_QUEUES
  );
}

async function loadAnalyticsDashboard(): Promise<AnalyticsDashboardPayload> {
  return fetchBae(
    BAE_ENDPOINTS.DASHBOARD_ANALYTICS,
    () => ({
      kpis: analyticsKpiFixture,
      qualityIssues: analyticsQualityIssuesFixture,
      articleBreakdown: []
    }),
    EMPTY_ANALYTICS_DASHBOARD
  );
}

export const baeDashboardService = {
  getExecutiveSummary: () => buildExecutiveSummary(),
  getStatusBreakdown: async () => {
    if (USE_FIXTURES) return statusBreakdownFixture;
    return buildStatusBreakdown(await loadTopics());
  },
  getSourceRegistryPanels: () =>
    fetchBae<SourceRegistryPanel[]>(BAE_ENDPOINTS.DASHBOARD_SOURCE_PANELS, () => sourceRegistryPanelsFixture, []),
  getTierDistribution: () =>
    fetchBae<Record<string, number>>(
      BAE_ENDPOINTS.DASHBOARD_TIER_DISTRIBUTION,
      () => tierDistributionFixture,
      {}
    ),
  getRuntimeAudit: () =>
    fetchBae<RuntimeAuditData>(
      BAE_ENDPOINTS.DASHBOARD_RUNTIME_AUDIT,
      () => runtimeAuditFixture,
      EMPTY_RUNTIME_AUDIT
    ),
  getSourceIntelligence: () =>
    fetchBae<SourceIntelligenceRow[]>(
      BAE_ENDPOINTS.DASHBOARD_SOURCE_INTELLIGENCE,
      () => sourceIntelligenceFixture,
      []
    ),
  getSourceDetail: async (id: string): Promise<SourceDetail | null> => {
    if (USE_FIXTURES) {
      const row = sourceIntelligenceFixture.find((r) => r.id === id);
      return row ? sourceDetailFixture(row) : null;
    }
    try {
      const response = await apiClient.get<ApiListResponse<SourceDetail>>(
        BAE_ENDPOINTS.SOURCE_DETAIL(id)
      );
      return response.data;
    } catch {
      return null;
    }
  },
  getTopics: () => loadTopics(),
  getContentQueue: () =>
    fetchBae(BAE_ENDPOINTS.DASHBOARD_CONTENT_QUEUE, () => contentQueueFixture, []),
  getApprovals: () => baeApprovalService.listApprovals(),
  getCalendar: () => baePlatformPackService.listCalendar(),
  getPlatformPacks: () => baePlatformPackService.listPacks(),
  getWebAssets: () =>
    fetchBae<WebAssetRow[]>(BAE_ENDPOINTS.DASHBOARD_WEB, () => webAssetsFixture, []),
  getCrmAttribution: () =>
    fetchBae<CrmAttributionRow[]>(BAE_ENDPOINTS.DASHBOARD_CRM, () => crmAttributionFixture, []),
  getScreenIssues: (context: ScreenIssueContext) =>
    fetchBae<ScreenIssue[]>(
      BAE_ENDPOINTS.DASHBOARD_SCREEN_ISSUES(context),
      () => screenIssuesFixture.filter((issue) => issue.context === context),
      []
    ),
  updateCrmLeadStatus: async (
    id: string,
    leadStatus: LeadStatus,
    patch?: Partial<CrmAttributionRow>
  ): Promise<CrmAttributionRow | null> => {
    if (USE_FIXTURES) {
      const index = crmAttributionFixture.findIndex((row) => row.id === id);
      if (index < 0) return null;
      return {
        ...crmAttributionFixture[index],
        ...patch,
        leadStatus,
        statusUpdatedAt: new Date().toISOString()
      };
    }
    try {
      const response = await apiClient.patch<ApiListResponse<CrmAttributionRow>>(
        BAE_ENDPOINTS.DASHBOARD_CRM_LEAD(id),
        { leadStatus, ...patch }
      );
      return response.data;
    } catch {
      return null;
    }
  },
  updateCrmLead: async (
    id: string,
    patch: Partial<CrmAttributionRow>
  ): Promise<CrmAttributionRow | null> => {
    if (USE_FIXTURES) {
      const index = crmAttributionFixture.findIndex((row) => row.id === id);
      if (index < 0) return null;
      return {
        ...crmAttributionFixture[index],
        ...patch,
        statusUpdatedAt: patch.leadStatus
          ? new Date().toISOString()
          : crmAttributionFixture[index].statusUpdatedAt
      };
    }
    try {
      const response = await apiClient.patch<ApiListResponse<CrmAttributionRow>>(
        BAE_ENDPOINTS.DASHBOARD_CRM_LEAD(id),
        patch
      );
      return response.data;
    } catch {
      return null;
    }
  },
  getAnalyticsKpi: async () => (await loadAnalyticsDashboard()).kpis,
  getAnalyticsQualityIssues: async () => (await loadAnalyticsDashboard()).qualityIssues,
  getAnalyticsDashboard: () => loadAnalyticsDashboard(),
  getMediaAssets: () =>
    USE_FIXTURES ? Promise.resolve(mediaAssetsFixture) : Promise.resolve([] as MediaAssetRow[]),
  getGovernanceRoles: () =>
    USE_FIXTURES ? Promise.resolve(governanceRolesFixture) : Promise.resolve([] as GovernanceRole[]),
  getGovernanceSettings: () =>
    USE_FIXTURES
      ? Promise.resolve(governanceSettingsFixture)
      : Promise.resolve([] as GovernanceSetting[]),
  getExecutiveQueues: () => buildExecutiveQueues()
};
