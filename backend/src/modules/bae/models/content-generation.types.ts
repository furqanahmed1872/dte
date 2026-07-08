import type { WebinarDeliveryPackDto } from './webinar-delivery.types';

export type TopicIntakeRowDto = {
  id: string;
  title: string;
  topicType: string;
  status: string;
  dashboardStatus: string;
  authorityScore: number;
  seoScore: number;
  urgencyScore: number;
  sourceName: string;
  sourceId?: string;
  campaignName?: string;
  createdAt: string;
  generationStatus: GenerationJobStatus;
  generationJobId?: string;
  generationStepLabel?: string;
  generationAttemptCount?: number;
  generationQueueAhead?: number;
  generationErrorMessage?: string;
  hasEvidence: boolean;
  hasDraft?: boolean;
  contentAssetId?: string;
  topicCategories: string[];
  categoryLabel: string;
};

export type SourceExcerptPreview = {
  fetchLogId?: string;
  sourceRef?: string;
  sourceName: string;
  businessKey: string;
  sourceTier: string | null;
  excerptPreview: string;
  fullExcerpt?: string;
  sourceUrl: string | null;
  pageTitle?: string | null;
  fetchedAt?: string | null;
  parserUsed?: string | null;
};

export type DraftBlockAttributionDto = {
  blockIndex: number;
  blockKind: 'intro' | 'paragraph' | 'bullet' | 'quote';
  blockText: string;
  sourceRef: string;
  fetchLogId: string;
  businessKey: string;
  sourceName: string;
  pageUrl: string;
  quotedFragment: string;
  excerptHighlightStart: number;
  excerptHighlightEnd: number;
};

export type DraftImageMetaDto = {
  imageUrl: string;
  altText: string;
  description?: string;
  tags: string[];
  placementKey?: string;
  sectionHeading?: string;
  sortOrder: number;
};

export type GenerationJobStatus = 'IDLE' | 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'BLOCKED';

export type GenerationJobPhase = 'EXTRACTING' | 'DRAFTING' | 'ASSEMBLING';

export type GenerationStatusDto = {
  jobId?: string;
  topicId?: string | null;
  jobType?: string;
  status: GenerationJobStatus;
  currentStep?: string;
  stepLabel?: string;
  phase?: GenerationJobPhase;
  startedAt?: string;
  finishedAt?: string;
  contentAssetId?: string;
  evidencePacketId?: string;
  workPacketId?: string;
  warnings: string[];
  errorMessage?: string;
  errorCode?: 'LLM_NOT_CONFIGURED' | 'LLM_CREDITS_EXHAUSTED' | 'LLM_AUTH_FAILED' | 'LLM_RATE_LIMIT';
  regenerate: boolean;
  attemptCount?: number;
  maxAttempts?: number;
  queueAhead?: number;
  result?: {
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
};

export type ContentQueueRowDto = {
  id: string;
  title: string;
  contentType: string;
  dashboardStatus: string;
  platformVersions: number;
  approvalStatus: string;
  riskLevel: string;
  campaignName: string;
  topicId: string;
  topicStatus: string;
  updatedAt: string;
  workPacketId?: string | null;
  approvalQueueReady?: boolean;
  versionNumber?: number;
  revisionSentAtVersion?: number;
};

export type RoutingStatus = 'ASSIGNED' | 'NEEDS_REVIEW' | 'UNASSIGNED';

export type ContentVersionRowDto = {
  versionNumber: number;
  contentTitle: string;
  contentSummary: string | null;
  changeType: string;
  changeNote: string | null;
  sourceVersionNumber: number | null;
  createdAt: string;
};

export type RollbackVersionResultDto = {
  contentAssetId: string;
  versionNumber: number;
  restoredFromVersion: number;
};

export type RegenerateSectionResultDto = {
  contentAssetId: string;
  versionNumber: number;
  warnings: string[];
};

export type ContentDetailDto = ContentQueueRowDto & {
  contentSummary: string | null;
  contentBody: string | null;
  evidencePacketId: string | null;
  versionNumber: number;
  topicStatus: string;
  topicTitle: string;
  topicCategories: string[];
  categoryLabel: string;
  selectedSources: SourceExcerptPreview[];
  blockAttributions: DraftBlockAttributionDto[];
  images: DraftImageMetaDto[];
  warnings: string[];
  ctaId: string | null;
  destinationId: string | null;
  ctaText: string | null;
  ctaType: string | null;
  destinationName: string | null;
  destinationUrl: string | null;
  destinationType: string | null;
  trackingCode: string | null;
  funnelStage: string | null;
  routingStatus: RoutingStatus;
  heroImageUrl?: string | null;
  versions?: ContentVersionRowDto[];
  webinarDeliveryPack?: WebinarDeliveryPackDto | null;
  revisionNote?: string | null;
};

export type GenerateDraftResultDto = {
  topicId: string;
  jobId: string;
  contentAssetId?: string;
  status: 'QUEUED';
  warnings: string[];
};
