import { z } from 'zod';
import { ContentLifecycleControlState, ContentLifecycleState } from './enums';

const lifecycleStateValues = Object.values(ContentLifecycleState) as [string, ...string[]];
const controlStateValues = Object.values(ContentLifecycleControlState) as [string, ...string[]];

export const transitionTopicSchema = z.object({
  toState: z.enum(lifecycleStateValues),
  reason: z.string().trim().min(1).optional(),
});

export type TransitionTopicInput = z.infer<typeof transitionTopicSchema>;

export const enterControlStateSchema = z.object({
  controlState: z.enum(controlStateValues),
  reason: z.string().trim().min(1, 'A reason is required'),
});

export type EnterControlStateInput = z.infer<typeof enterControlStateSchema>;

export const clearControlStateSchema = z.object({
  reason: z.string().trim().min(1).optional(),
});

export type ClearControlStateInput = z.infer<typeof clearControlStateSchema>;

export const listControlStateQuerySchema = z.object({
  state: z.enum(controlStateValues).optional(),
});

export type ListControlStateQuery = z.infer<typeof listControlStateQuerySchema>;
