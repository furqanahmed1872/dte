import { prisma } from '../../../lib/prisma';
import { AnalyticsEventType } from '../../bae/models/enums';

export type ResolvedPublishedBlogContext = {
  contentAssetId: string;
  platformPackId: string;
  destinationId: string | null;
  trackingReference: string | null;
};

export type CreateBlogAnalyticsEventRecord = {
  contentId: string;
  platformPackId: string;
  eventType: string;
  eventSource: string;
  metricValue: number;
  eventTimestamp: Date;
  sessionIdentifier: string | null;
  trackingReference: string | null;
  destinationId: string | null;
};

export class BlogAnalyticsRepository {
  async resolvePublishedBlogContext(params: {
    trackingReference?: string;
    platformPackId?: string;
    contentAssetId?: string;
  }): Promise<ResolvedPublishedBlogContext | null> {
    const publishedBlogWhere = {
      platformName: 'BLOG' as const,
      ingestStatus: 'PUBLISHED' as const,
    };

    let ingest = null;

    if (params.platformPackId) {
      ingest = await prisma.pendingPublishContent.findFirst({
        where: { ...publishedBlogWhere, platformPackId: params.platformPackId },
      });
    }

    if (!ingest && params.contentAssetId) {
      ingest = await prisma.pendingPublishContent.findFirst({
        where: { ...publishedBlogWhere, contentAssetId: params.contentAssetId },
        orderBy: { ingestedAt: 'desc' },
      });
    }

    if (!ingest && params.trackingReference) {
      ingest = await prisma.pendingPublishContent.findFirst({
        where: { ...publishedBlogWhere, trackingCode: params.trackingReference },
        orderBy: { ingestedAt: 'desc' },
      });
    }

    if (!ingest) return null;

    const pack = await prisma.platformPack.findUnique({
      where: { id: ingest.platformPackId },
      select: { destinationId: true },
    });

    return {
      contentAssetId: ingest.contentAssetId,
      platformPackId: ingest.platformPackId,
      destinationId: pack?.destinationId ?? null,
      trackingReference: ingest.trackingCode,
    };
  }

  async createEvent(record: CreateBlogAnalyticsEventRecord) {
    return prisma.analyticsEvent.create({
      data: {
        contentId: record.contentId,
        platformPackId: record.platformPackId,
        eventType: record.eventType,
        eventSource: record.eventSource,
        metricValue: record.metricValue,
        eventTimestamp: record.eventTimestamp,
        sessionIdentifier: record.sessionIdentifier,
        trackingReference: record.trackingReference,
        destinationId: record.destinationId,
      },
    });
  }
}

export const blogAnalyticsRepository = new BlogAnalyticsRepository();

export const BLOG_ANALYTICS_EVENT_SOURCE = 'PAP_BLOG';

export const PUBLIC_BLOG_ANALYTICS_EVENT_TYPES = new Set<string>([
  AnalyticsEventType.IMPRESSION,
  AnalyticsEventType.CLICK,
]);
