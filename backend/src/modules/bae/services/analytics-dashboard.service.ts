import { approvalCenterService } from './approval-center.service';
import { contentGenerationService } from './content-generation.service';
import { platformPackService } from './platform-pack.service';
import { ApprovalStatus } from '../models/enums';
import type {
  AnalyticsDashboardDto,
  AnalyticsQualityIssueDto,
  ArticlePerformanceDto,
  ExecutiveQueuesDto,
  ExecutiveSummaryDto,
  KpiMetricDto,
} from '../models/analytics-dashboard.types';
import {
  analyticsDashboardRepository,
  AnalyticsEventType,
  BLOG_EVENT_SOURCE,
  type AnalyticsDashboardRepository,
} from '../repositories/analytics-dashboard.repository';
import {
  ANALYTICS_PERIOD_DAYS,
  clickToLeadRatePct,
  currentWeekLabel,
} from '../utils/analytics-period';

function isToday(iso: string): boolean {
  const date = new Date(iso);
  const now = new Date();
  return date.toDateString() === now.toDateString();
}

function leadQueueTitle(fullName: string, serviceInterest: string | null): string {
  return serviceInterest ? `${fullName} — ${serviceInterest}` : fullName;
}

export class AnalyticsDashboardService {
  constructor(private readonly repo: AnalyticsDashboardRepository = analyticsDashboardRepository) {}

  async getAnalyticsDashboard(): Promise<AnalyticsDashboardDto> {
    const [kpis, articleBreakdown, qualityIssues] = await Promise.all([
      this.buildKpis(),
      this.buildArticleBreakdown(),
      this.buildQualityIssues(),
    ]);
    return { kpis, qualityIssues, articleBreakdown };
  }

  async getExecutiveSummary(): Promise<ExecutiveSummaryDto> {
    const [approvals, calendar, topics, kpis, leadsCreated] = await Promise.all([
      approvalCenterService.listApprovals(),
      platformPackService.listCalendar(),
      contentGenerationService.listTopics(),
      this.buildKpis(),
      this.countRecentLeads(),
    ]);

    const pendingApprovals = approvals.filter((row) => row.approvalStatus === ApprovalStatus.PENDING);
    const impressions = this.metricValue(kpis, 'total_impressions');
    const clicks = this.metricValue(kpis, 'total_clicks');
    const snapshotPeriod = kpis[0]?.snapshotPeriod ?? currentWeekLabel();

    return {
      pendingApprovalsToday: pendingApprovals.filter((row) => isToday(row.submittedAt)).length,
      scheduledCount: calendar.filter((event) => Boolean(event.scheduledAt)).length,
      blockersCount: topics.filter((topic) => topic.dashboardStatus === 'Blocked/Error').length,
      performanceSummary: {
        totalImpressions: impressions,
        totalClicks: clicks,
        leadsCreated,
        snapshotPeriod,
      },
      newLeadsCount: leadsCreated,
      newLeadsPeriodDays: ANALYTICS_PERIOD_DAYS,
    };
  }

  async getExecutiveQueues(): Promise<ExecutiveQueuesDto> {
    const since = this.repo.periodStart();
    const [approvals, topics, leads] = await Promise.all([
      approvalCenterService.listApprovals(),
      contentGenerationService.listTopics(),
      this.repo.listRecentInboundLeads(since),
    ]);

    const approvalPending = approvals
      .filter((row) => row.approvalStatus === ApprovalStatus.PENDING)
      .slice(0, 10)
      .map((row) => ({
        id: row.id,
        title: row.contentTitle,
        status: 'CPA Review Pending',
        assignee: row.reviewerName,
        updatedAt: row.submittedAt,
      }));

    const blocked = topics
      .filter((topic) => topic.dashboardStatus === 'Blocked/Error')
      .slice(0, 10)
      .map((topic) => ({
        id: topic.id,
        title: topic.title,
        status: topic.dashboardStatus,
        updatedAt: topic.createdAt,
      }));

    const newLeads = leads.slice(0, 10).map((lead) => ({
      id: lead.id,
      title: leadQueueTitle(lead.fullName, lead.serviceInterest),
      status: 'Captured',
      updatedAt: lead.createdAt.toISOString(),
      href: `/dashboard/pap?leadId=${encodeURIComponent(lead.id)}`,
    }));

    return { approvalPending, blocked, newLeads };
  }

  private async buildKpis(): Promise<KpiMetricDto[]> {
    const since = this.repo.periodStart();
    const snapshotPeriod = currentWeekLabel();
    const [aggregates, leadsCreated, topicScores] = await Promise.all([
      this.repo.sumEventsSince(since),
      this.repo.countInboundLeadsSince(since),
      this.repo.averageTopicScores(),
    ]);

    const blogAggregates = aggregates.filter((row) => row.eventSource === BLOG_EVENT_SOURCE);
    const impressions = this.repo.sumByEventType(blogAggregates, AnalyticsEventType.IMPRESSION);
    const clicks = this.repo.sumByEventType(blogAggregates, AnalyticsEventType.CLICK);

    const metrics: KpiMetricDto[] = [
      {
        id: `kpi-${snapshotPeriod}-impressions`,
        category: 'CONTENT_REACH',
        metricName: 'total_impressions',
        metricValue: impressions,
        metricSource: BLOG_EVENT_SOURCE,
        snapshotPeriod,
      },
      {
        id: `kpi-${snapshotPeriod}-leads`,
        category: 'LEAD_GENERATION',
        metricName: 'leads_created',
        metricValue: leadsCreated,
        metricSource: 'PAP_INBOUND',
        snapshotPeriod,
      },
      {
        id: `kpi-${snapshotPeriod}-clicks`,
        category: 'ENGAGEMENT',
        metricName: 'total_clicks',
        metricValue: clicks,
        metricSource: BLOG_EVENT_SOURCE,
        snapshotPeriod,
      },
      {
        id: `kpi-${snapshotPeriod}-authority`,
        category: 'AUTHORITY_GROWTH',
        metricName: 'avg_authority_score',
        metricValue: topicScores.authority,
        metricSource: 'BAE_INTERNAL',
        snapshotPeriod,
      },
      {
        id: `kpi-${snapshotPeriod}-seo`,
        category: 'SEO',
        metricName: 'avg_seo_score',
        metricValue: topicScores.seo,
        metricSource: 'BAE_INTERNAL',
        snapshotPeriod,
      },
      {
        id: `kpi-${snapshotPeriod}-conversion`,
        category: 'CONVERSION',
        metricName: 'click_to_lead_rate',
        metricValue: clickToLeadRatePct(clicks, leadsCreated),
        metricSource: 'BAE_INTERNAL',
        snapshotPeriod,
      },
    ];

    await this.repo.upsertKpiSnapshots(
      snapshotPeriod,
      metrics.map((metric) => ({
        category: metric.category,
        metricName: metric.metricName,
        metricValue: metric.metricValue,
        metricSource: metric.metricSource,
      })),
    );

    return metrics;
  }

  private async buildQualityIssues(): Promise<AnalyticsQualityIssueDto[]> {
    const [errors, failedPacks] = await Promise.all([
      this.repo.listOpenErrorEvents(),
      this.repo.listFailedPlatformPacks(),
    ]);

    const issues: AnalyticsQualityIssueDto[] = errors.map((row) => ({
      id: row.id,
      title: row.errorType.replace(/_/g, ' '),
      severity: row.escalationSeverity ?? 'MODERATE',
      description: row.errorMessage,
    }));

    for (const pack of failedPacks) {
      issues.push({
        id: `pack-failed-${pack.id}`,
        title: `${pack.contentAsset.contentTitle} — publish failed`,
        severity: 'MODERATE',
        description: `Platform pack ${pack.platformName} is in FAILED status. Review error log and retry.`,
      });
    }

    return issues;
  }

  private async buildArticleBreakdown(): Promise<ArticlePerformanceDto[]> {
    const since = this.repo.periodStart();
    const rows = await this.repo.listArticlePerformanceSince(since);

    return rows.map((row) => ({
      contentId: row.contentId,
      contentTitle: row.contentTitle,
      platformSource: row.platformSource,
      impressions: row.impressions,
      clicks: row.clicks,
      clickThroughRate:
        row.impressions > 0 ? Math.round((row.clicks / row.impressions) * 10_000) / 100 : 0,
    }));
  }

  private metricValue(kpis: KpiMetricDto[], metricName: string): number {
    return kpis.find((kpi) => kpi.metricName === metricName)?.metricValue ?? 0;
  }

  private countRecentLeads(): Promise<number> {
    return this.repo.countInboundLeadsSince(this.repo.periodStart());
  }
}

export const analyticsDashboardService = new AnalyticsDashboardService();
