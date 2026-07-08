/// <reference types="bun-types" />
import { describe, expect, it } from 'bun:test';
import { BlogAnalyticsService } from '../blog-analytics.service';
import type { BlogAnalyticsRepository } from '../../repositories/blog-analytics.repository';

function createMockRepo(
  overrides: Partial<BlogAnalyticsRepository> = {},
): BlogAnalyticsRepository {
  return {
    resolvePublishedBlogContext: async () => ({
      contentAssetId: 'content-1',
      platformPackId: 'pack-1',
      destinationId: 'dest-1',
      trackingReference: 'BAE-CTA-TEST-001',
    }),
    createEvent: async (record) => ({
      id: 'event-1',
      contentId: record.contentId,
      platformPackId: record.platformPackId,
      eventType: record.eventType,
      eventSource: record.eventSource,
      metricValue: record.metricValue,
      eventTimestamp: record.eventTimestamp,
      sessionIdentifier: record.sessionIdentifier,
      trackingReference: record.trackingReference,
      destinationId: record.destinationId,
      evidencePacketId: null,
      createdAt: record.eventTimestamp,
    }),
    ...overrides,
  } as BlogAnalyticsRepository;
}

describe('BlogAnalyticsService', () => {
  it('records IMPRESSION for a published blog context', async () => {
    const service = new BlogAnalyticsService(createMockRepo());
    const event = await service.recordEvent({
      eventType: 'IMPRESSION',
      trackingReference: 'BAE-CTA-TEST-001',
      metricValue: 1,
    });

    expect(event.eventType).toBe('IMPRESSION');
    expect(event.eventSource).toBe('PAP_BLOG');
    expect(event.contentId).toBe('content-1');
    expect(event.platformPackId).toBe('pack-1');
  });

  it('rejects unknown published blog identifiers', async () => {
    const service = new BlogAnalyticsService(
      createMockRepo({
        resolvePublishedBlogContext: async () => null,
      }),
    );

    await expect(
      service.recordEvent({
        eventType: 'CLICK',
        platformPackId: '00000000-0000-4000-8000-000000000099',
      }),
    ).rejects.toMatchObject({
      message: 'No published blog matches the provided tracking reference or identifiers',
    });
  });
});
