import type { BaePromptId } from '../utils/prompt-registry';
import { getBaePromptVersionMap } from '../utils/prompt-registry';

export type DraftQualitySnapshot = {
  groundingPct?: number;
  groundedFragments?: number;
  totalFragments?: number;
  wordCount?: number;
  lengthTier?: string;
  llmAttempts?: number;
};

export type JobQualityMatrix = {
  promptVersions: Record<string, string>;
  phasesMs: Record<string, number>;
  totalMs?: number;
  draft?: DraftQualitySnapshot;
  evidence?: {
    sourceCount?: number;
    fetchMs?: number;
  };
};

export function createEmptyQualityMatrix(promptIds: BaePromptId[] = ['BLOG_DRAFT']): JobQualityMatrix {
  return {
    promptVersions: getBaePromptVersionMap(promptIds),
    phasesMs: {},
  };
}

export function mergeQualityMatrix(
  base: JobQualityMatrix,
  patch: Partial<JobQualityMatrix>,
): JobQualityMatrix {
  return {
    promptVersions: { ...base.promptVersions, ...patch.promptVersions },
    phasesMs: { ...base.phasesMs, ...patch.phasesMs },
    totalMs: patch.totalMs ?? base.totalMs,
    draft: patch.draft ? { ...base.draft, ...patch.draft } : base.draft,
    evidence: patch.evidence ? { ...base.evidence, ...patch.evidence } : base.evidence,
  };
}

export function recordPhaseMs(
  matrix: JobQualityMatrix,
  step: string,
  durationMs: number,
): JobQualityMatrix {
  return {
    ...matrix,
    phasesMs: {
      ...matrix.phasesMs,
      [step]: (matrix.phasesMs[step] ?? 0) + durationMs,
    },
  };
}
