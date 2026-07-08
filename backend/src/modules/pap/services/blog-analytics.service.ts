import { ValidationError } from '../../../errors/app-error';
import { AnalyticsEventType } from '../../bae/models/enums';
import type {
  BlogAnalyticsEventDto,
  CreateBlogAnalyticsEventInput,
} from '../models/blog-analytics.schema';
import {
  BLOG_ANALYTICS_EVENT_SOURCE,
  blogAnalyticsRepository,
  type BlogAnalyticsRepository,
  PUBLIC_BLOG_ANALYTICS_EVENT_TYPES,
} from '../repositories/blog-analytics.repository';

function toDto(row: {
  id: string;
  eventType: string;
  eventSource: string | null;
  metricValue: { toNumber(): number } | null;
  eventTimestamp: Date;
  contentId: string | null;
  platformPackId: string | null;
  trackingReference: string | null;
}): BlogAnalyticsEventDto {
  return {
    id: row.id,
    eventType: row.eventType,
    eventSource: row.eventSource ?? BLOG_ANALYTICS_EVENT_SOURCE,
    metricValue: Number(row.metricValue ?? 1),
    eventTimestamp: row.eventTimestamp.toISOString(),
    contentId: row.contentId,
    platformPackId: row.platformPackId,
    trackingReference: row.trackingReference,
  };
}

export class BlogAnalyticsService {
  constructor(private readonly repo: BlogAnalyticsRepository = blogAnalyticsRepository) {}

  async recordEvent(input: CreateBlogAnalyticsEventInput): Promise<BlogAnalyticsEventDto> {
    if (!PUBLIC_BLOG_ANALYTICS_EVENT_TYPES.has(input.eventType)) {
      throw new ValidationError('Unsupported analytics event type');
    }

    const context = await this.repo.resolvePublishedBlogContext({
      trackingReference: input.trackingReference,
      platformPackId: input.platformPackId,
      contentAssetId: input.contentAssetId,
    });

    if (!context) {
      throw new ValidationError(
        'No published blog matches the provided tracking reference or identifiers',
      );
    }

    const sessionIdentifier =
      input.sessionIdentifier ??
      (input.pageUrl ? `page:${input.pageUrl}` : null);

    const row = await this.repo.createEvent({
      contentId: context.contentAssetId,
      platformPackId: context.platformPackId,
      eventType: input.eventType,
      eventSource: BLOG_ANALYTICS_EVENT_SOURCE,
      metricValue: input.metricValue,
      eventTimestamp: new Date(),
      sessionIdentifier,
      trackingReference: context.trackingReference ?? input.trackingReference ?? null,
      destinationId: context.destinationId,
    });

    return toDto(row);
  }
}

export const blogAnalyticsService = new BlogAnalyticsService();

export { AnalyticsEventType };
