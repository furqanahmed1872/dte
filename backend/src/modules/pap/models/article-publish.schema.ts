import { z } from 'zod';

export const articleListQuerySchema = z.object({
  status: z.enum(['all', 'pending', 'published', 'failed']).optional().default('all'),
});

export type ArticleListQuery = z.infer<typeof articleListQuerySchema>;

export const articleIdParamSchema = z.object({
  id: z.string().uuid(),
});
