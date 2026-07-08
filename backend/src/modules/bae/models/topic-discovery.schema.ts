import { z } from 'zod';

export const topicDiscoverySuggestionSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  suggestedFormat: z.enum(['BLOG', 'WEBINAR']),
  categories: z.array(z.string()).default([]),
  whyNow: z.string().optional(),
  sourceRefs: z
    .array(
      z.object({
        businessKey: z.string(),
        sourceName: z.string(),
        tier: z.string(),
      }),
    )
    .default([]),
});

export const topicDiscoveryJobResultSchema = z.object({
  suggestions: z.array(topicDiscoverySuggestionSchema),
  tiersScanned: z.array(z.string()),
  sourcesFetched: z.number().int().nonnegative(),
});

export type TopicDiscoverySuggestion = z.infer<typeof topicDiscoverySuggestionSchema>;
export type TopicDiscoveryJobResult = z.infer<typeof topicDiscoveryJobResultSchema>;

export type RegistryExcerpt = {
  sourceId: string;
  businessKey: string;
  sourceName: string;
  tier: string;
  fetchUrl: string;
  excerpt: string;
};
