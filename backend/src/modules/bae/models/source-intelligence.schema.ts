import { z } from 'zod';
import { RegistryApprovalState, SourceTier } from './enums';

export const sourceListQuerySchema = z.object({
  tier: z.nativeEnum(SourceTier).optional(),
  approvalState: z.nativeEnum(RegistryApprovalState).optional(),
  freshness: z.string().optional(),
  search: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const sourceIntakeSchema = z.object({
  sourceName: z.string().min(1),
  sourceTier: z.nativeEnum(SourceTier),
  primaryUrl: z.string().url(),
  sourceClass: z.string().min(1),
  jurisdiction: z.string().min(1),
  domainUse: z.string().default('BAE'),
  permittedUse: z.string().optional(),
  prohibitedUse: z.string().optional(),
  riskLevel: z.string().default('MEDIUM'),
});

export const sourceUpdateSchema = z.object({
  sourceName: z.string().min(1).optional(),
  sourceTier: z.nativeEnum(SourceTier).optional(),
  primaryUrl: z.string().url().optional(),
  sourceClass: z.string().min(1).optional(),
  jurisdiction: z.string().min(1).optional(),
  domainUse: z.string().optional(),
  permittedUse: z.string().optional(),
  prohibitedUse: z.string().optional(),
  riskLevel: z.string().optional(),
  approvalState: z.nativeEnum(RegistryApprovalState).optional(),
});

export const sourceApprovalSchema = z.object({
  toState: z.nativeEnum(RegistryApprovalState),
  reason: z.string().optional(),
});

export const topicIntakeSchema = z.object({
  topicTitle: z.string().min(1),
  topicSummary: z.string().optional(),
  contentFormat: z.enum(['BLOG', 'WEBINAR']).default('BLOG'),
});

export const fetchSourcesSchema = z.object({
  refetchSources: z.boolean().optional().default(true),
});

export const topicFromSourceSchema = z.object({
  sourceId: z.string().uuid(),
  topicTitle: z.string().min(1),
  topicType: z.string().min(1),
  topicSummary: z.string().optional(),
});

export const createEvidencePacketSchema = z.object({
  topicId: z.string().uuid(),
  authoritySourceIds: z.array(z.string().uuid()).min(1),
  evidencePacketType: z.string().default('TOPIC'),
  claimUseBoundary: z.string().default('Educational use — CPA review required for release'),
});

export const createCitationSchema = z.object({
  evidencePacketId: z.string().uuid(),
  authoritySourceId: z.string().uuid(),
  sourceFetchLogId: z.string().uuid().optional(),
  claimId: z.string().optional(),
  citationType: z.string().default('DIRECT_SUPPORT'),
  supportSufficiency: z.string().default('SUPPORTED'),
  sourceExcerptSummary: z.string().min(1),
});

export type SourceListQuery = z.infer<typeof sourceListQuerySchema>;
export type SourceIntakeInput = z.infer<typeof sourceIntakeSchema>;
export type SourceUpdateInput = z.infer<typeof sourceUpdateSchema>;
export type SourceApprovalInput = z.infer<typeof sourceApprovalSchema>;
export type TopicIntakeInput = z.infer<typeof topicIntakeSchema>;
export type FetchSourcesInput = z.infer<typeof fetchSourcesSchema>;
export type TopicFromSourceInput = z.infer<typeof topicFromSourceSchema>;
export type CreateEvidencePacketInput = z.infer<typeof createEvidencePacketSchema>;
export type CreateCitationInput = z.infer<typeof createCitationSchema>;
