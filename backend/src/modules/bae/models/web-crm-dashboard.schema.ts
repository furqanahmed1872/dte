import { z } from 'zod';

export const screenIssuesQuerySchema = z.object({
  context: z.enum(['web', 'crm']),
});

export const updateCrmLeadSchema = z.object({
  leadStatus: z.string().optional(),
  notes: z.string().nullable().optional(),
  followUpOwner: z.string().nullable().optional(),
  qualified: z.boolean().nullable().optional(),
  consultationOutcome: z.string().nullable().optional(),
});

export type ScreenIssuesQuery = z.infer<typeof screenIssuesQuerySchema>;
export type UpdateCrmLeadInput = z.infer<typeof updateCrmLeadSchema>;
