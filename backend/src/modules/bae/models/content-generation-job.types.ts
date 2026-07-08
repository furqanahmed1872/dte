import type { Prisma } from '@prisma/client';
import type {
  ContentGenerationJobStatus,
  ContentGenerationJobStep,
  ContentGenerationJobType,
} from '../models/enums';
import type { JobQualityMatrix } from '../jobs/draft-quality-matrix';

export type ContentGenerateJobPayload = {
  contentType: 'BLOG' | 'WEBINAR' | 'ALERT' | 'EDUCATIONAL';
  regenerate: boolean;
  refetchSources: boolean;
  contentAssetId?: string;
  /** Set when the job auto-retries after a recoverable draft block. */
  draftRetryAttempt?: number;
  lastGroundingPct?: number;
  lastBlockedReason?: string;
};

/** @deprecated use ContentGenerateJobPayload */
export type BlogGenerateJobPayload = ContentGenerateJobPayload;

export type ContentGenerationJobResult = {
  selectedSourceCount?: number;
  selectedBusinessKeys?: string[];
  selectedTiers?: Record<string, number>;
  workPacketId?: string;
  approvalQueueReady?: boolean;
  contentAssetId?: string;
  evidencePacketId?: string;
  qualityMatrix?: JobQualityMatrix;
  suggestions?: Array<{
    title: string;
    summary: string;
    suggestedFormat: 'BLOG' | 'WEBINAR';
    categories: string[];
    whyNow?: string;
    sourceRefs: { businessKey: string; sourceName: string; tier: string }[];
  }>;
  tiersScanned?: string[];
  sourcesFetched?: number;
};

export type ContentGenerationJobRecord = {
  id: string;
  jobType: ContentGenerationJobType;
  topicId: string | null;
  contentAssetId: string | null;
  requestedById: string | null;
  status: ContentGenerationJobStatus;
  currentStep: ContentGenerationJobStep;
  payload: ContentGenerateJobPayload;
  result: ContentGenerationJobResult | null;
  evidencePacketId: string | null;
  workPacketId: string | null;
  warnings: string[];
  errorMessage: string | null;
  attemptCount: number;
  lastHeartbeatAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type JobQueueMessage = {
  v: 1;
  jobId: string;
  jobType: ContentGenerationJobType;
  topicId?: string | null;
  createdAt: string;
};

export type JobStepUpdateInput = {
  currentStep?: ContentGenerationJobStep;
  status?: ContentGenerationJobStatus;
  evidencePacketId?: string | null;
  contentAssetId?: string | null;
  workPacketId?: string | null;
  result?: ContentGenerationJobResult;
  warnings?: string[];
  errorMessage?: string | null;
  heartbeat?: boolean;
};

export function parseJobPayload(raw: Prisma.JsonValue): ContentGenerateJobPayload {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const contentTypeRaw = obj.contentType;
  const contentType =
    contentTypeRaw === 'WEBINAR' ||
    contentTypeRaw === 'ALERT' ||
    contentTypeRaw === 'EDUCATIONAL'
      ? contentTypeRaw
      : 'BLOG';
  return {
    contentType,
    regenerate: obj.regenerate === true,
    refetchSources: obj.refetchSources !== false,
    contentAssetId: typeof obj.contentAssetId === 'string' ? obj.contentAssetId : undefined,
    draftRetryAttempt:
      typeof obj.draftRetryAttempt === 'number' ? obj.draftRetryAttempt : undefined,
    lastGroundingPct:
      typeof obj.lastGroundingPct === 'number' ? obj.lastGroundingPct : undefined,
    lastBlockedReason:
      typeof obj.lastBlockedReason === 'string' ? obj.lastBlockedReason : undefined,
  };
}

export function parseJobResult(raw: Prisma.JsonValue | null): ContentGenerationJobResult | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return raw as ContentGenerationJobResult;
}

export function parseJobWarnings(raw: Prisma.JsonValue): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((w): w is string => typeof w === 'string');
}

export const JOB_STEP_LABELS: Record<ContentGenerationJobStep, string> = {
  QUEUED: 'Queued',
  SOURCES_SELECTING: 'Selecting sources',
  SOURCES_SELECTED: 'Sources selected',
  EXTRACTING: 'Fetching and extracting evidence',
  EVIDENCE_READY: 'Evidence ready',
  DRAFTING: 'Writing draft',
  DRAFT_SAVED: 'Draft saved',
  GENERATING_IMAGE: 'Generating hero image',
  ASSEMBLING: 'Assembling work packet',
  COMPLETED: 'Complete',
};
