/// <reference types="bun-types" />
import { describe, expect, it } from 'bun:test';
import { AnalyticsDashboardService } from '../analytics-dashboard.service';
import { AnalyticsEventType } from '../../models/enums';
import type { AnalyticsDashboardRepository } from '../../repositories/analytics-dashboard.repository';

function createMockRepo(overrides: Partial<AnalyticsDashboardRepository> = {}): AnalyticsDashboardRepository {
  return {
    periodStart: () => new Date('2026-06-23T00:00:00Z'),
    sumEventsSince: async () => [
      { eventType: AnalyticsEventType.IMPRESSION, eventSource: 'PAP_BLOG', total: 1000 },
      { eventType: AnalyticsEventType.CLICK, eventSource: 'PAP_BLOG', total: 50 },
    ],
    countInboundLeadsSince: async () => 3,
    averageTopicScores: async () => ({ authority: 90, seo: 82 }),
    listOpenErrorEvents: async () => [],
    listFailedPlatformPacks: async () => [],
    upsertKpiSnapshots: async () => undefined,
    sumByEventType: (aggregates, eventType) =>
      aggregates.filter((row) => row.eventType === eventType).reduce((sum, row) => sum + row.total, 0),
    listArticlePerformanceSince: async () => [],
    dominantEventSource: () => 'PAP_BLOG',
    listRecentInboundLeads: async () => [],
    ...overrides,
  } as AnalyticsDashboardRepository;
}

describe('AnalyticsDashboardService', () => {
  it('builds KPI metrics from repository aggregates', async () => {
    const service = new AnalyticsDashboardService(createMockRepo());
    const { kpis } = await service.getAnalyticsDashboard();

    expect(kpis).toHaveLength(6);
    expect(kpis.find((kpi) => kpi.metricName === 'total_impressions')?.metricValue).toBe(1000);
    expect(kpis.find((kpi) => kpi.metricName === 'total_clicks')?.metricValue).toBe(50);
    expect(kpis.find((kpi) => kpi.metricName === 'leads_created')?.metricValue).toBe(3);
    expect(kpis.find((kpi) => kpi.metricName === 'total_impressions')?.metricSource).toBe('PAP_BLOG');
  });
});
