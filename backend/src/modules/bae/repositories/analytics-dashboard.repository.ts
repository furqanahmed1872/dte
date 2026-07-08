import { prisma } from '../../../lib/prisma';
import { AnalyticsEventType } from '../models/enums';
import { ANALYTICS_PERIOD_DAYS, periodStart } from '../utils/analytics-period';

export const BLOG_EVENT_SOURCE = 'PAP_BLOG';

export type AnalyticsEventAggregate = {
  eventType: string;
  eventSource: string | null;
  total: number;
};

export type ArticlePerformanceAggregate = {
  contentId: string;
  contentTitle: string;
  platformSource: string;
  impressions: number;
  clicks: number;
};

export class AnalyticsDashboardRepository {
  async sumEventsSince(since: Date): Promise<AnalyticsEventAggregate[]> {
    const rows = await prisma.analyticsEvent.groupBy({
      by: ['eventType', 'eventSource'],
      where: { eventTimestamp: { gte: since } },
      _sum: { metricValue: true },
    });

    return rows.map((row) => ({
      eventType: row.eventType,
      eventSource: row.eventSource,
      total: Number(row._sum.metricValue ?? 0),
    }));
  }

  async countInboundLeadsSince(since: Date): Promise<number> {
    return prisma.inboundLead.count({
      where: { createdAt: { gte: since } },
    });
  }

  async averageTopicScores(): Promise<{ authority: number; seo: number }> {
    const result = await prisma.topic.aggregate({
      _avg: { authorityScore: true, seoScore: true },
    });
    return {
      authority: Math.round(Number(result._avg.authorityScore ?? 0) * 100) / 100,
      seo: Math.round(Number(result._avg.seoScore ?? 0) * 100) / 100,
    };
  }

  async listOpenErrorEvents(limit = 20) {
    return prisma.errorEventLog.findMany({
      where: { recoveryStatus: { in: ['OPEN', 'IN_PROGRESS'] } },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async listFailedPlatformPacks(limit = 10) {
    return prisma.platformPack.findMany({
      where: { publishStatus: 'FAILED' },
      include: {
        contentAsset: { select: { contentTitle: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: limit,
    });
  }

  async upsertKpiSnapshots(
    period: string,
    metrics: Array<{
      category: string;
      metricName: string;
      metricValue: number;
      metricSource: string;
    }>,
  ): Promise<void> {
    const generatedAt = new Date();
    for (const metric of metrics) {
      const existing = await prisma.kpiSnapshot.findFirst({
        where: {
          snapshotPeriod: period,
          kpiCategory: metric.category,
          metricName: metric.metricName,
        },
      });

      if (existing) {
        await prisma.kpiSnapshot.update({
          where: { id: existing.id },
          data: {
            metricValue: metric.metricValue,
            metricSource: metric.metricSource,
            generatedAt,
          },
        });
      } else {
        await prisma.kpiSnapshot.create({
          data: {
            snapshotPeriod: period,
            kpiCategory: metric.category,
            metricName: metric.metricName,
            metricValue: metric.metricValue,
            metricSource: metric.metricSource,
            generatedAt,
          },
        });
      }
    }
  }

  async listArticlePerformanceSince(since: Date): Promise<ArticlePerformanceAggregate[]> {
    const publishedBlogs = await prisma.pendingPublishContent.findMany({
      where: { platformName: 'BLOG', ingestStatus: 'PUBLISHED' },
      select: { contentAssetId: true, title: true },
      orderBy: { ingestedAt: 'desc' },
    });

    if (publishedBlogs.length === 0) return [];

    const contentIds = publishedBlogs.map((row) => row.contentAssetId);

    const eventRows = await prisma.analyticsEvent.groupBy({
      by: ['contentId', 'eventType'],
      where: {
        eventTimestamp: { gte: since },
        contentId: { in: contentIds },
        eventSource: BLOG_EVENT_SOURCE,
        eventType: { in: [AnalyticsEventType.IMPRESSION, AnalyticsEventType.CLICK] },
      },
      _sum: { metricValue: true },
    });

    const metricsByContent = new Map<string, { impressions: number; clicks: number }>();
    for (const contentId of contentIds) {
      metricsByContent.set(contentId, { impressions: 0, clicks: 0 });
    }

    for (const row of eventRows) {
      if (!row.contentId) continue;
      const bucket = metricsByContent.get(row.contentId) ?? { impressions: 0, clicks: 0 };
      const total = Number(row._sum.metricValue ?? 0);
      if (row.eventType === AnalyticsEventType.IMPRESSION) {
        bucket.impressions += total;
      } else if (row.eventType === AnalyticsEventType.CLICK) {
        bucket.clicks += total;
      }
      metricsByContent.set(row.contentId, bucket);
    }

    const titleByContentId = new Map(
      publishedBlogs.map((row) => [row.contentAssetId, row.title] as const),
    );

    return publishedBlogs.map((blog) => {
      const metrics = metricsByContent.get(blog.contentAssetId) ?? { impressions: 0, clicks: 0 };
      return {
        contentId: blog.contentAssetId,
        contentTitle: titleByContentId.get(blog.contentAssetId) ?? 'Unknown article',
        platformSource: BLOG_EVENT_SOURCE,
        impressions: metrics.impressions,
        clicks: metrics.clicks,
      };
    });
  }

  sumByEventType(aggregates: AnalyticsEventAggregate[], eventType: string): number {
    return aggregates
      .filter((row) => row.eventType === eventType)
      .reduce((sum, row) => sum + row.total, 0);
  }

  dominantEventSource(aggregates: AnalyticsEventAggregate[]): string {
    const totals = new Map<string, number>();
    for (const row of aggregates) {
      const key = row.eventSource ?? 'BAE_INTERNAL';
      totals.set(key, (totals.get(key) ?? 0) + row.total);
    }
    let best = 'BAE_INTERNAL';
    let bestTotal = 0;
    for (const [source, total] of totals) {
      if (total > bestTotal) {
        best = source;
        bestTotal = total;
      }
    }
    return best;
  }

  async listRecentInboundLeads(since: Date) {
    return prisma.inboundLead.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
    });
  }

  periodStart() {
    return periodStart(ANALYTICS_PERIOD_DAYS);
  }
}

export const analyticsDashboardRepository = new AnalyticsDashboardRepository();

export { AnalyticsEventType };
