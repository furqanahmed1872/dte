import { z } from 'zod';

export const updatePlatformPackSchema = z.object({
  platformCopy: z.string().min(1).max(50000).optional(),
  markReviewed: z.boolean().optional(),
});

export const schedulePlatformPackSchema = z.object({
  scheduledAt: z.string().datetime(),
});

export type UpdatePlatformPackInput = z.infer<typeof updatePlatformPackSchema>;
export type SchedulePlatformPackInput = z.infer<typeof schedulePlatformPackSchema>;
