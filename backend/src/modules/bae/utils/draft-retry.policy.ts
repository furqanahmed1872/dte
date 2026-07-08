import { env } from '../../../config/env';
import type { ContentGenerateJobPayload } from '../models/content-generation-job.types';
import { resolveMinGroundingPctForJobAttempt } from './grounding';

const GROUNDING_BLOCK = /grounding check/i;
const LENGTH_BLOCK = /too short|validation/i;
const SIMILARITY_BLOCK = /similar/i;

export function isRecoverableDraftBlockReason(reason: string | null | undefined): boolean {
  if (!reason?.trim()) return false;
  return (
    GROUNDING_BLOCK.test(reason) ||
    LENGTH_BLOCK.test(reason) ||
    SIMILARITY_BLOCK.test(reason)
  );
}

export function shouldAutoRetryDraftJob(
  attemptCount: number,
  blockedReason: string | null | undefined,
): boolean {
  if (env.BAE_DRAFT_JOB_RETRY_ENABLED === false) return false;
  if (attemptCount >= env.JOB_MAX_ATTEMPTS) return false;
  return isRecoverableDraftBlockReason(blockedReason);
}

export function buildRetryJobPayload(
  payload: ContentGenerateJobPayload,
  input: {
    attemptCount: number;
    blockedReason: string;
    groundingPct?: number;
  },
): ContentGenerateJobPayload {
  const nextAttempt = input.attemptCount + 1;
  const refetchOnLastChance = nextAttempt >= env.JOB_MAX_ATTEMPTS;

  return {
    ...payload,
    regenerate: payload.regenerate ?? false,
    refetchSources: refetchOnLastChance || payload.refetchSources,
    draftRetryAttempt: nextAttempt,
    lastGroundingPct: input.groundingPct ?? payload.lastGroundingPct,
    lastBlockedReason: input.blockedReason.slice(0, 500),
  };
}

export function resolveDraftRetryMinGroundingPct(jobAttempt: number): number {
  return resolveMinGroundingPctForJobAttempt(jobAttempt, env.JOB_MAX_ATTEMPTS);
}
