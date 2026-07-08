import { z } from 'zod';

export const contentQueueQuerySchema = z.object({
  status: z.string().optional(),
  contentType: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export const generateDraftSchema = z.object({
  contentType: z.enum(['BLOG', 'WEBINAR', 'ALERT', 'EDUCATIONAL']).default('BLOG'),
  regenerate: z.boolean().optional().default(false),
  refetchSources: z.boolean().optional().default(false),
  contentAssetId: z.string().uuid().optional(),
});

export const rollbackVersionSchema = z.object({
  targetVersion: z.coerce.number().int().min(1),
});

export const regenerateSectionSchema = z.object({
  selectedText: z.string().min(20, 'Select or paste at least 20 characters from the draft'),
  instruction: z.string().max(2000).optional(),
});

export type ContentQueueQuery = z.infer<typeof contentQueueQuerySchema>;
export type GenerateDraftInput = z.infer<typeof generateDraftSchema>;
export type RollbackVersionInput = z.infer<typeof rollbackVersionSchema>;
export type RegenerateSectionInput = z.infer<typeof regenerateSectionSchema>;
