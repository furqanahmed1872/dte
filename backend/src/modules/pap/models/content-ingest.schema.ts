import { z } from 'zod';

export const contentIngestSchema = z.object({
  platformPackId: z.string().uuid(),
  contentAssetId: z.string().uuid(),
  platformName: z.string().min(1).max(100),
  title: z.string().min(1).max(500),
  body: z.string().min(1),
  ctaText: z.string().min(1).max(500),
  destinationUrl: z.string().url().max(2000),
  trackingCode: z.string().max(200).optional(),
  approvalId: z.string().uuid().optional(),
  evidencePacketId: z.string().uuid().optional(),
});

export type ContentIngestInput = z.infer<typeof contentIngestSchema>;

export type ContentIngestResult = {
  id: string;
  ingestStatus: string;
  ingestedAt: string;
};
