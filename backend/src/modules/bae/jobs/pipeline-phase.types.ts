import type { ContentGenerationJobStep } from '../models/enums';
import { ContentGenerationJobStep as JobStep } from '../models/enums';
import type { ContentGenerationJobResult } from '../models/content-generation-job.types';

export type PipelineCheckpoint = {
  onStep?: (step: ContentGenerationJobStep, patch?: Partial<ContentGenerationJobResult>) => Promise<void>;
};

export type EvidencePhaseInput = {
  topicId: string;
  reviewerId: string;
  refetchSources: boolean;
  skipIfEvidencePacketId?: string | null;
};

export type EvidencePhaseResult = {
  status: 'COMPLETED' | 'BLOCKED';
  evidencePacketId?: string;
  blockedReason?: string;
  selectedBusinessKeys?: string[];
  selectedTiers?: Record<string, number>;
  fetchDurationMs?: number;
};

export type DraftPhaseInput = {
  topicId: string;
  contentType: string;
  regenerate: boolean;
  reviewerId?: string;
  skipIfContentAssetId?: string | null;
  minGroundingPct?: number;
  priorGroundingPct?: number;
  jobAttempt?: number;
};

export type DraftPhaseResult = {
  status: 'REVIEW_PENDING' | 'BLOCKED';
  contentAssetId?: string;
  blockedReason?: string;
  warnings: string[];
  draftQuality?: import('./draft-quality-matrix').DraftQualitySnapshot;
};

export type AssemblyPhaseInput = {
  topicId: string;
  contentAssetId: string;
  reviewerId: string;
};

export type AssemblyPhaseResult = {
  workPacketId?: string;
  approvalQueueReady: boolean;
  warnings: string[];
};

export type HeroImagePhaseInput = {
  contentAssetId: string;
  regenerate: boolean;
  skipIfHeroImageUrl?: string | null;
};

export type HeroImagePhaseResult = {
  heroImageUrl?: string;
  warnings: string[];
};

export type BannerImagePhaseInput = {
  contentAssetId: string;
  regenerate?: boolean;
};

export type BannerImagePhaseResult = {
  bannerImageUrl?: string;
  warnings: string[];
};

export type BodyImagesPhaseInput = {
  contentAssetId: string;
};

export type BodyImagesPhaseResult = {
  generated: number;
  warnings: string[];
};

export { JobStep };
