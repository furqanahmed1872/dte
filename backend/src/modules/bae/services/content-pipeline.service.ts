import { runContentGenerationGraph } from '../agents/content-generation.graph';
import { runWorkPacketPipeline } from '../agents/work-packet/work-packet-pipeline';
import type { GenerateDraftInput } from '../models/content-generation.schema';
import { ContentGenerationJobStep } from '../models/enums';
import {
  getActiveEvidencePacket,
  topicHasActiveEvidence,
} from '../services/evidence-packet.service';
import { sourceIntelligenceService } from '../services/source-intelligence.service';
import type {
  AssemblyPhaseInput,
  AssemblyPhaseResult,
  BodyImagesPhaseInput,
  BodyImagesPhaseResult,
  BannerImagePhaseInput,
  BannerImagePhaseResult,
  DraftPhaseInput,
  DraftPhaseResult,
  EvidencePhaseInput,
  EvidencePhaseResult,
  HeroImagePhaseInput,
  HeroImagePhaseResult,
  PipelineCheckpoint,
} from '../jobs/pipeline-phase.types';
import { generateAndPersistHeroImage } from '../services/blog-hero-image.service';
import { generateAndPersistBannerImage } from '../services/blog-banner-image.service';
import { generateAndPersistBodyImages } from '../services/blog-body-image.service';

export type PipelinePhase = 'EXTRACTING' | 'DRAFTING' | 'ASSEMBLING';

export type PipelineResult = {
  topicId: string;
  contentAssetId: string;
  status: 'REVIEW_PENDING' | 'BLOCKED' | 'APPROVAL_PENDING';
  warnings: string[];
  blockedReason?: string;
  workPacketId?: string;
  approvalQueueReady?: boolean;
  evidencePacketId?: string;
  phase?: PipelinePhase;
};

export type ContentPipelineDeps = {
  fetchSourcesForTopic: typeof sourceIntelligenceService.fetchSourcesForTopic;
  topicHasActiveEvidence: typeof topicHasActiveEvidence;
  getActiveEvidencePacket: typeof getActiveEvidencePacket;
  runContentGenerationGraph: typeof runContentGenerationGraph;
  runWorkPacketPipeline: typeof runWorkPacketPipeline;
  generateAndPersistHeroImage: typeof generateAndPersistHeroImage;
  generateAndPersistBannerImage: typeof generateAndPersistBannerImage;
  generateAndPersistBodyImages: typeof generateAndPersistBodyImages;
};

const defaultDeps: ContentPipelineDeps = {
  fetchSourcesForTopic: (...args) => sourceIntelligenceService.fetchSourcesForTopic(...args),
  topicHasActiveEvidence,
  getActiveEvidencePacket,
  runContentGenerationGraph,
  runWorkPacketPipeline,
  generateAndPersistHeroImage,
  generateAndPersistBannerImage,
  generateAndPersistBodyImages,
};

export class ContentPipelineService {
  constructor(private readonly deps: ContentPipelineDeps = defaultDeps) {}

  async runEvidencePhase(
    input: EvidencePhaseInput,
    checkpoint?: PipelineCheckpoint,
  ): Promise<EvidencePhaseResult> {
    if (input.skipIfEvidencePacketId) {
      return { status: 'COMPLETED', evidencePacketId: input.skipIfEvidencePacketId };
    }

    const hasEvidence = await this.deps.topicHasActiveEvidence(input.topicId);
    const needsExtraction = input.refetchSources || !hasEvidence;

    if (!needsExtraction) {
      const packet = await this.deps.getActiveEvidencePacket(input.topicId);
      if (packet?.id) {
        await checkpoint?.onStep?.(ContentGenerationJobStep.EVIDENCE_READY, {
          evidencePacketId: packet.id,
        });
        return { status: 'COMPLETED', evidencePacketId: packet.id };
      }
    }

    await checkpoint?.onStep?.(ContentGenerationJobStep.SOURCES_SELECTING);
    await checkpoint?.onStep?.(ContentGenerationJobStep.EXTRACTING);

    const fetchResult = await this.deps.fetchSourcesForTopic(input.topicId, input.reviewerId, {
      refetchSources: input.refetchSources || !hasEvidence,
    });

    if (fetchResult.status === 'BLOCKED' || !fetchResult.evidencePacketId) {
      return {
        status: 'BLOCKED',
        blockedReason: fetchResult.blockedReason ?? 'Source fetch failed',
        evidencePacketId: fetchResult.evidencePacketId,
      };
    }

    const selectedCount = fetchResult.selectedBusinessKeys?.length ?? 0;
    await checkpoint?.onStep?.(ContentGenerationJobStep.SOURCES_SELECTED, {
      selectedSourceCount: selectedCount,
      selectedBusinessKeys: fetchResult.selectedBusinessKeys,
      selectedTiers: fetchResult.selectedTiers,
    });
    await checkpoint?.onStep?.(ContentGenerationJobStep.EVIDENCE_READY, {
      evidencePacketId: fetchResult.evidencePacketId,
      selectedSourceCount: selectedCount,
      selectedBusinessKeys: fetchResult.selectedBusinessKeys,
      selectedTiers: fetchResult.selectedTiers,
    });

    return {
      status: 'COMPLETED',
      evidencePacketId: fetchResult.evidencePacketId,
      selectedBusinessKeys: fetchResult.selectedBusinessKeys,
      selectedTiers: fetchResult.selectedTiers,
      fetchDurationMs: fetchResult.fetchDurationMs,
    };
  }

  async runDraftPhase(
    input: DraftPhaseInput,
    checkpoint?: PipelineCheckpoint,
  ): Promise<DraftPhaseResult> {
    if (input.skipIfContentAssetId) {
      return {
        status: 'REVIEW_PENDING',
        contentAssetId: input.skipIfContentAssetId,
        warnings: [],
      };
    }

    await checkpoint?.onStep?.(ContentGenerationJobStep.DRAFTING);

    const draftResult = await this.deps.runContentGenerationGraph(
      input.topicId,
      input.contentType,
      input.regenerate,
      input.reviewerId,
      {
        minGroundingPct: input.minGroundingPct,
        priorGroundingPct: input.priorGroundingPct,
        jobAttempt: input.jobAttempt,
      },
    );

    if (draftResult.status === 'BLOCKED' || !draftResult.contentAssetId) {
      return {
        status: 'BLOCKED',
        blockedReason: draftResult.blockedReason ?? 'Draft generation blocked',
        warnings: draftResult.warnings ?? [],
        draftQuality: draftResult.draftQuality,
      };
    }

    await checkpoint?.onStep?.(ContentGenerationJobStep.DRAFT_SAVED, {
      contentAssetId: draftResult.contentAssetId,
    });

    return {
      status: 'REVIEW_PENDING',
      contentAssetId: draftResult.contentAssetId,
      warnings: draftResult.warnings ?? [],
      draftQuality: draftResult.draftQuality,
    };
  }

  async runHeroImagePhase(
    input: HeroImagePhaseInput,
    checkpoint?: PipelineCheckpoint,
  ): Promise<HeroImagePhaseResult> {
    if (input.skipIfHeroImageUrl) {
      return { heroImageUrl: input.skipIfHeroImageUrl, warnings: [] };
    }

    await checkpoint?.onStep?.(ContentGenerationJobStep.GENERATING_IMAGE, {
      contentAssetId: input.contentAssetId,
    });

    const result = await this.deps.generateAndPersistHeroImage({
      contentAssetId: input.contentAssetId,
      regenerate: input.regenerate,
    });

    const warnings: string[] = [];
    if (result.warning) {
      warnings.push(result.warning);
    }

    return {
      heroImageUrl: result.heroImageUrl,
      warnings,
    };
  }

  async runBannerImagePhase(
    input: BannerImagePhaseInput,
    checkpoint?: PipelineCheckpoint,
  ): Promise<BannerImagePhaseResult> {
    await checkpoint?.onStep?.(ContentGenerationJobStep.GENERATING_IMAGE, {
      contentAssetId: input.contentAssetId,
    });

    const result = await this.deps.generateAndPersistBannerImage({
      contentAssetId: input.contentAssetId,
      regenerate: input.regenerate,
    });

    const warnings: string[] = [];
    if (result.warning) warnings.push(result.warning);

    return {
      bannerImageUrl: result.bannerImageUrl,
      warnings,
    };
  }

  async runBodyImagesPhase(
    input: BodyImagesPhaseInput,
    checkpoint?: PipelineCheckpoint,
  ): Promise<BodyImagesPhaseResult> {
    await checkpoint?.onStep?.(ContentGenerationJobStep.GENERATING_IMAGE, {
      contentAssetId: input.contentAssetId,
    });

    const result = await this.deps.generateAndPersistBodyImages({
      contentAssetId: input.contentAssetId,
    });

    return {
      generated: result.generated,
      warnings: result.warnings,
    };
  }

  async runAssemblyPhase(
    input: AssemblyPhaseInput,
    checkpoint?: PipelineCheckpoint,
  ): Promise<AssemblyPhaseResult> {
    await checkpoint?.onStep?.(ContentGenerationJobStep.ASSEMBLING);

    const packetWarnings: string[] = [];
    let workPacketId: string | undefined;
    let approvalQueueReady = false;

    try {
      const packet = await this.deps.runWorkPacketPipeline({
        topicId: input.topicId,
        contentAssetId: input.contentAssetId,
        reviewerId: input.reviewerId,
      });
      workPacketId = packet.workPacketId;
      approvalQueueReady = packet.approvalQueueReady;
      packetWarnings.push(...packet.warnings);
    } catch (err) {
      packetWarnings.push(err instanceof Error ? err.message : 'Work packet assembly failed');
    }

    await checkpoint?.onStep?.(ContentGenerationJobStep.COMPLETED, {
      workPacketId,
      approvalQueueReady,
      contentAssetId: input.contentAssetId,
    });

    return {
      workPacketId,
      approvalQueueReady,
      warnings: packetWarnings,
    };
  }

  /** Full inline pipeline — used by tests and legacy callers only. */
  async run(
    topicId: string,
    input: GenerateDraftInput,
    reviewerId?: string,
  ): Promise<PipelineResult> {
    if (!reviewerId) {
      return {
        topicId,
        contentAssetId: '',
        status: 'BLOCKED',
        warnings: [],
        blockedReason: 'Authentication required',
        phase: 'EXTRACTING',
      };
    }

    const evidence = await this.runEvidencePhase({
      topicId,
      reviewerId,
      refetchSources: input.refetchSources === true,
    });

    if (evidence.status === 'BLOCKED' || !evidence.evidencePacketId) {
      return {
        topicId,
        contentAssetId: '',
        status: 'BLOCKED',
        warnings: [],
        blockedReason: evidence.blockedReason ?? 'Evidence required',
        evidencePacketId: evidence.evidencePacketId,
        phase: 'EXTRACTING',
      };
    }

    const draft = await this.runDraftPhase({
      topicId,
      contentType: input.contentType,
      regenerate: input.regenerate ?? false,
      reviewerId,
    });

    if (draft.status === 'BLOCKED' || !draft.contentAssetId) {
      return {
        topicId,
        contentAssetId: '',
        status: 'BLOCKED',
        warnings: draft.warnings,
        blockedReason: draft.blockedReason ?? 'Draft blocked',
        evidencePacketId: evidence.evidencePacketId,
        phase: 'DRAFTING',
      };
    }

    const heroImage = await this.runHeroImagePhase({
      contentAssetId: draft.contentAssetId,
      regenerate: input.regenerate ?? false,
    });

    const bodyImages = await this.runBodyImagesPhase({
      contentAssetId: draft.contentAssetId,
    });

    const assembly = await this.runAssemblyPhase({
      topicId,
      contentAssetId: draft.contentAssetId,
      reviewerId,
    });

    return {
      topicId,
      contentAssetId: draft.contentAssetId,
      status: assembly.approvalQueueReady ? 'APPROVAL_PENDING' : draft.status,
      workPacketId: assembly.workPacketId,
      approvalQueueReady: assembly.approvalQueueReady,
      warnings: [...draft.warnings, ...heroImage.warnings, ...bodyImages.warnings, ...assembly.warnings],
      evidencePacketId: evidence.evidencePacketId,
    };
  }
}

export const contentPipelineService = new ContentPipelineService();
