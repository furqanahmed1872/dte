import { z } from 'zod';

const blogAnalyticsEventTypeSchema = z.enum(['IMPRESSION', 'CLICK']);

export const createBlogAnalyticsEventSchema = z
  .object({
    eventType: blogAnalyticsEventTypeSchema,
    trackingReference: z.string().trim().min(1).max(120).optional(),
    platformPackId: z.string().uuid().optional(),
    contentAssetId: z.string().uuid().optional(),
    sessionIdentifier: z.string().trim().min(1).max(120).optional(),
    metricValue: z.coerce.number().positive().max(10_000).default(1),
    pageUrl: z.string().trim().url().max(2048).optional(),
    referrer: z.string().trim().max(2048).optional(),
  })
  .refine(
    (body) =>
      Boolean(body.trackingReference) || Boolean(body.platformPackId) || Boolean(body.contentAssetId),
    { message: 'trackingReference, platformPackId, or contentAssetId is required' },
  );

export type CreateBlogAnalyticsEventInput = z.infer<typeof createBlogAnalyticsEventSchema>;

export type BlogAnalyticsEventDto = {
  id: string;
  eventType: string;
  eventSource: string;
  metricValue: number;
  eventTimestamp: string;
  contentId: string | null;
  platformPackId: string | null;
  trackingReference: string | null;
};
