import { prisma } from '../../../lib/prisma';
import {
  ContentGenerationJobStatus,
  ContentGenerationJobStep,
  isJobStepAtLeast,
} from '../models/enums';
import type { ContentGenerationJobRecord } from '../models/content-generation-job.types';
import {
  contentGenerationJobRepository,
  type ContentGenerationJobRepository,
} from '../repositories/content-generation-job.repository';
import { contentPipelineService, type ContentPipelineService } from '../services/content-pipeline.service';
import { ensureBlogImageMetasForGeneration } from '../services/blog-image-meta-sync.service';
import type { DraftLengthTier } from '../utils/draft-length-target';
import { minimumBlogImageCountForLengthTier } from '../utils/blog-image-specs';
import { retryMissingBlogImages } from '../services/blog-image-retry.service';
import { syncTopicLifecycleAfterGeneration } from '../services/topic-lifecycle-sync.service';
import { generateAndPersistWebinarDeliveryPack } from '../services/webinar-delivery.service';
import { baeJobLog } from '../utils/pipeline-logger';
import { classifyLlmError, normalizeLlmBlockedReason } from '../utils/llm-error';
import { recordLlmJobError } from '../services/openrouter-status.service';
import {
  buildRetryJobPayload,
  resolveDraftRetryMinGroundingPct,
  shouldAutoRetryDraftJob,
} from '../utils/draft-retry.policy';
import { dispatchContentGenerationJob } from './job-dispatch';
import {
  createEmptyQualityMatrix,
  mergeQualityMatrix,
  recordPhaseMs,
  type JobQualityMatrix,
} from './draft-quality-matrix';

export type BlogGenerateProcessorDeps = {
  repo: ContentGenerationJobRepository;
  pipeline: ContentPipelineService;
  getContentAssetHeroUrl?: (contentAssetId: string) => Promise<string | null>;
};

const defaultDeps: BlogGenerateProcessorDeps = {
  repo: contentGenerationJobRepository,
  pipeline: contentPipelineService,
  getContentAssetHeroUrl: async (contentAssetId) => {
    const asset = await prisma.contentAsset.findUnique({
      where: { id: contentAssetId },
      select: { heroImageUrl: true },
    });
    return asset?.heroImageUrl ?? null;
  },
};

async function markJobBlocked(
  deps: BlogGenerateProcessorDeps,
  job: ContentGenerationJobRecord,
  input: {
    errorMessage: string;
    currentStep: ContentGenerationJobStep;
    warnings?: string[];
    result?: Record<string, unknown>;
    evidencePacketId?: string;
    contentAssetId?: string;
  },
): Promise<void> {
  const normalized = normalizeLlmBlockedReason(input.errorMessage);
  const code = classifyLlmError(input.errorMessage) ?? classifyLlmError(normalized);
  recordLlmJobError(code);

  await deps.repo.markTerminal(job.id, ContentGenerationJobStatus.BLOCKED, {
    errorMessage: normalized,
    currentStep: input.currentStep,
    warnings: input.warnings,
    evidencePacketId: input.evidencePacketId,
    contentAssetId: input.contentAssetId,
    result: input.result,
  });

  baeJobLog.terminal({
    jobId: job.id,
    topicId: job.topicId,
    status: 'BLOCKED',
    currentStep: input.currentStep,
    contentAssetId: input.contentAssetId ?? null,
    errorMessage: normalized,
    warningCount: input.warnings?.length ?? 0,
  });
}

async function tryRequeueDraftRetry(
  deps: BlogGenerateProcessorDeps,
  job: ContentGenerationJobRecord,
  input: {
    blockedReason: string;
    currentStep: ContentGenerationJobStep;
    warnings: string[];
    result?: Record<string, unknown>;
    evidencePacketId?: string | null;
    groundingPct?: number;
  },
): Promise<boolean> {
  if (!shouldAutoRetryDraftJob(job.attemptCount, input.blockedReason)) {
    return false;
  }

  const retryPayload = buildRetryJobPayload(job.payload, {
    attemptCount: job.attemptCount,
    blockedReason: input.blockedReason,
    groundingPct: input.groundingPct,
  });
  const nextRun = retryPayload.draftRetryAttempt ?? job.attemptCount + 1;
  const minGroundingPct = resolveDraftRetryMinGroundingPct(nextRun);
  const retryWarnings = [
    ...input.warnings,
    `Auto-retry queued (${nextRun}): ${input.blockedReason.slice(0, 180)} — next run min grounding ${minGroundingPct}%`,
  ];

  await deps.repo.requeueForDraftRetry(job.id, {
    payload: retryPayload,
    warnings: retryWarnings,
    currentStep:
      input.evidencePacketId
        ? ContentGenerationJobStep.EVIDENCE_READY
        : ContentGenerationJobStep.QUEUED,
    result: input.result ?? undefined,
    evidencePacketId: input.evidencePacketId,
  });

  await dispatchContentGenerationJob({
    v: 1,
    jobId: job.id,
    jobType: job.jobType,
    topicId: job.topicId,
    createdAt: new Date().toISOString(),
  });

  baeJobLog.skipped({
    jobId: job.id,
    reason: 'requeued_for_draft_retry',
    status: ContentGenerationJobStatus.QUEUED,
  });

  return true;
}

export async function processBlogGenerateJob(
  job: ContentGenerationJobRecord,
  deps: BlogGenerateProcessorDeps = defaultDeps,
): Promise<void> {
  const live = await deps.repo.findById(job.id);
  if (!live) {
    baeJobLog.skipped({ jobId: job.id, reason: 'job_not_found', status: 'UNKNOWN' });
    return;
  }

  if (live.status === ContentGenerationJobStatus.COMPLETED) {
    baeJobLog.skipped({
      jobId: live.id,
      reason: 'already_terminal',
      status: live.status,
    });
    return;
  }

  if (
    live.status === ContentGenerationJobStatus.BLOCKED ||
    live.status === ContentGenerationJobStatus.FAILED ||
    live.status === ContentGenerationJobStatus.CANCELLED
  ) {
    baeJobLog.skipped({
      jobId: live.id,
      reason: 'terminal_status',
      status: live.status,
    });
    return;
  }

  job = live;

  const topicId = job.topicId;
  if (!topicId) {
    await deps.repo.markTerminal(job.id, ContentGenerationJobStatus.FAILED, {
      errorMessage: 'Content generation job missing topicId',
      currentStep: job.currentStep,
    });
    return;
  }

  let current = await deps.repo.markRunning(job.id);
  baeJobLog.started({
    jobId: current.id,
    topicId,
    jobType: current.jobType,
    attemptCount: current.attemptCount,
    currentStep: current.currentStep,
    regenerate: current.payload.regenerate,
  });
  const reviewerId = current.requestedById;
  if (!reviewerId) {
    await deps.repo.markTerminal(job.id, ContentGenerationJobStatus.BLOCKED, {
      errorMessage: 'Reviewer required for content generation',
      currentStep: current.currentStep,
    });
    return;
  }

  const payload = current.payload;
  const jobAttempt = payload.draftRetryAttempt ?? current.attemptCount;
  const minGroundingPct = resolveDraftRetryMinGroundingPct(jobAttempt);
  const warnings: string[] = [...current.warnings];
  const jobStartedAt = Date.now();
  let lastStepAt = jobStartedAt;
  let qualityMatrix: JobQualityMatrix = createEmptyQualityMatrix(
    payload.contentType === 'WEBINAR'
      ? ['WEBINAR_DRAFT', 'WEBINAR_DELIVERY_SLIDES', 'WEBINAR_DELIVERY_SCRIPT', 'BLOG_HERO_IMAGE', 'VOICE_TONE_CHECK']
      : ['BLOG_DRAFT', 'BLOG_HERO_IMAGE', 'VOICE_TONE_CHECK'],
  );

  const persistQualityMatrix = async (patch?: Partial<JobQualityMatrix>) => {
    if (patch) {
      qualityMatrix = mergeQualityMatrix(qualityMatrix, patch);
    }
    current = await deps.repo.updateStep(current.id, {
      heartbeat: true,
      result: {
        ...(current.result ?? {}),
        qualityMatrix,
      },
    });
  };

  const checkpoint = {
    onStep: async (step: ContentGenerationJobStep, patch?: Record<string, unknown>) => {
      const now = Date.now();
      const stepMs = now - lastStepAt;
      qualityMatrix = recordPhaseMs(qualityMatrix, step, stepMs);
      baeJobLog.step({
        jobId: current.id,
        topicId,
        step,
        elapsedMs: now - jobStartedAt,
        stepMs,
        contentAssetId: current.contentAssetId,
      });
      lastStepAt = now;
      current = await deps.repo.updateStep(current.id, {
        currentStep: step,
        heartbeat: true,
        result: {
          ...(patch ? { ...(current.result ?? {}), ...patch } : current.result ?? {}),
          qualityMatrix,
        },
        evidencePacketId:
          typeof patch?.evidencePacketId === 'string' ? patch.evidencePacketId : undefined,
        contentAssetId:
          typeof patch?.contentAssetId === 'string' ? patch.contentAssetId : undefined,
        workPacketId: typeof patch?.workPacketId === 'string' ? patch.workPacketId : undefined,
      });
    },
  };

  const skipEvidence =
    isJobStepAtLeast(current.currentStep, ContentGenerationJobStep.EVIDENCE_READY) &&
    Boolean(current.evidencePacketId);

  if (!skipEvidence) {
    const evidence = await deps.pipeline.runEvidencePhase(
      {
        topicId,
        reviewerId,
        refetchSources: payload.refetchSources,
        skipIfEvidencePacketId: current.evidencePacketId,
      },
      checkpoint,
    );

    if (evidence.status === 'BLOCKED' || !evidence.evidencePacketId) {
      qualityMatrix = mergeQualityMatrix(qualityMatrix, {
        totalMs: Date.now() - jobStartedAt,
        evidence: {
          sourceCount: evidence.selectedBusinessKeys?.length,
          fetchMs: evidence.fetchDurationMs,
        },
      });
      await markJobBlocked(deps, current, {
        errorMessage: evidence.blockedReason ?? 'Evidence step blocked',
        currentStep: ContentGenerationJobStep.EXTRACTING,
        warnings,
        evidencePacketId: evidence.evidencePacketId,
        result: { ...(current.result ?? {}), qualityMatrix },
      });
      return;
    }

    qualityMatrix = mergeQualityMatrix(qualityMatrix, {
      evidence: {
        sourceCount: evidence.selectedBusinessKeys?.length,
        fetchMs: evidence.fetchDurationMs,
      },
    });
    await persistQualityMatrix();

    current = await deps.repo.updateStep(current.id, {
      evidencePacketId: evidence.evidencePacketId,
      currentStep: ContentGenerationJobStep.EVIDENCE_READY,
      heartbeat: true,
      result: {
        selectedSourceCount: evidence.selectedBusinessKeys?.length,
        selectedBusinessKeys: evidence.selectedBusinessKeys,
        selectedTiers: evidence.selectedTiers,
        evidencePacketId: evidence.evidencePacketId,
      },
    });
  }

  const skipDraft =
    !payload.regenerate &&
    isJobStepAtLeast(current.currentStep, ContentGenerationJobStep.DRAFT_SAVED) &&
    Boolean(current.contentAssetId);

  let contentAssetId = current.contentAssetId;

  if (!skipDraft) {
    if (payload.regenerate && payload.contentAssetId) {
      const asset = await prisma.contentAsset.findUnique({
        where: { id: payload.contentAssetId },
        select: { id: true },
      });
      if (!asset) {
        await markJobBlocked(deps, current, {
          errorMessage: 'Content asset not found for regeneration',
          currentStep: ContentGenerationJobStep.DRAFTING,
        });
        return;
      }
    }

    const draft = await deps.pipeline.runDraftPhase(
      {
        topicId,
        contentType: payload.contentType,
        regenerate: payload.regenerate,
        reviewerId,
        // Regenerate must rewrite the draft — never skip because the job row already has contentAssetId.
        skipIfContentAssetId: payload.regenerate ? undefined : current.contentAssetId,
        minGroundingPct,
        priorGroundingPct: payload.lastGroundingPct,
        jobAttempt,
      },
      checkpoint,
    );

    warnings.push(...draft.warnings);

    if (draft.status === 'BLOCKED' || !draft.contentAssetId) {
      qualityMatrix = mergeQualityMatrix(qualityMatrix, {
        totalMs: Date.now() - jobStartedAt,
        draft: draft.draftQuality,
      });
      const blockedReason = draft.blockedReason ?? 'Draft step blocked';
      const requeued = await tryRequeueDraftRetry(deps, current, {
        blockedReason,
        currentStep: ContentGenerationJobStep.DRAFTING,
        warnings,
        result: { ...(current.result ?? {}), qualityMatrix },
        evidencePacketId: current.evidencePacketId,
        groundingPct: draft.draftQuality?.groundingPct,
      });
      if (requeued) {
        return;
      }
      await markJobBlocked(deps, current, {
        errorMessage: blockedReason,
        currentStep: ContentGenerationJobStep.DRAFTING,
        warnings,
        result: { ...(current.result ?? {}), qualityMatrix },
      });
      return;
    }

    qualityMatrix = mergeQualityMatrix(qualityMatrix, { draft: draft.draftQuality });
    await persistQualityMatrix();

    contentAssetId = draft.contentAssetId ?? undefined;
    current = await deps.repo.updateStep(current.id, {
      contentAssetId,
      currentStep: ContentGenerationJobStep.DRAFT_SAVED,
      heartbeat: true,
      result: { ...(current.result ?? {}), contentAssetId },
      warnings,
    });

    if (payload.contentType === 'WEBINAR' && contentAssetId) {
      const asset = await prisma.contentAsset.findUnique({
        where: { id: contentAssetId },
        select: { webinarDeliveryPack: true },
      });
      if (!asset?.webinarDeliveryPack) {
        try {
          await generateAndPersistWebinarDeliveryPack(contentAssetId);
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Webinar script and slides generation failed';
          await markJobBlocked(deps, current, {
            errorMessage: message,
            currentStep: ContentGenerationJobStep.DRAFT_SAVED,
            warnings,
            contentAssetId,
          });
          return;
        }
      }
    }
  }

  if (!contentAssetId) {
    await deps.repo.markTerminal(current.id, ContentGenerationJobStatus.FAILED, {
      errorMessage: 'Draft completed without content asset id',
      currentStep: current.currentStep,
      warnings,
    });
    return;
  }

  const metaRowCount = await ensureBlogImageMetasForGeneration(contentAssetId);
  const lengthTier = qualityMatrix.draft?.lengthTier as DraftLengthTier | undefined;
  const minImageRows = minimumBlogImageCountForLengthTier(lengthTier);
  if (metaRowCount === 0) {
    await deps.repo.markTerminal(current.id, ContentGenerationJobStatus.FAILED, {
      errorMessage: 'Image metadata sync produced zero rows — cannot generate images',
      currentStep: ContentGenerationJobStep.GENERATING_IMAGE,
      warnings,
      contentAssetId,
    });
    return;
  }
  if (metaRowCount < minImageRows) {
    warnings.push(
      `Image metadata backfilled to ${metaRowCount} rows before image generation (expected ≥${minImageRows})`,
    );
  }

  const heroImage = await deps.pipeline.runHeroImagePhase(
    {
      contentAssetId,
      regenerate: payload.regenerate,
    },
    checkpoint,
  );

  warnings.push(...heroImage.warnings);

  const bannerImage = await deps.pipeline.runBannerImagePhase(
    {
      contentAssetId,
      regenerate: payload.regenerate,
    },
    checkpoint,
  );

  warnings.push(...bannerImage.warnings);

  const bodyImages = await deps.pipeline.runBodyImagesPhase(
    {
      contentAssetId,
    },
    checkpoint,
  );

  warnings.push(...bodyImages.warnings);

  const imageRetry = await retryMissingBlogImages(contentAssetId);
  if (imageRetry.retriedHero || imageRetry.retriedBanner || imageRetry.retriedBodyCount > 0) {
    warnings.push(
      `Image retry: hero=${imageRetry.retriedHero} banner=${imageRetry.retriedBanner} body=${imageRetry.retriedBodyCount}`,
    );
  }
  warnings.push(...imageRetry.warnings);

  const assembly = await deps.pipeline.runAssemblyPhase(
    {
      topicId,
      contentAssetId,
      reviewerId,
    },
    checkpoint,
  );

  warnings.push(...assembly.warnings);

  const topicBeforeSync = await prisma.topic.findUnique({
    where: { id: topicId },
    select: { status: true },
  });

  const lifecycleWarnings = await syncTopicLifecycleAfterGeneration({
    topicId,
    contentAssetId,
    regenerated: payload.regenerate,
    approvalQueueReady: assembly.approvalQueueReady,
  });
  warnings.push(...lifecycleWarnings);

  const topicAfterSync = await prisma.topic.findUnique({
    where: { id: topicId },
    select: { status: true },
  });

  baeJobLog.lifecycleSync({
    jobId: current.id,
    topicId,
    approvalQueueReady: assembly.approvalQueueReady,
    warnings: lifecycleWarnings,
    topicStatusBefore: topicBeforeSync?.status,
    topicStatusAfter: topicAfterSync?.status,
  });

  const totalMs = Date.now() - jobStartedAt;

  await deps.repo.markTerminal(current.id, ContentGenerationJobStatus.COMPLETED, {
    currentStep: ContentGenerationJobStep.COMPLETED,
    contentAssetId,
    workPacketId: assembly.workPacketId,
    evidencePacketId: current.evidencePacketId ?? undefined,
    warnings,
    result: {
      ...(current.result ?? {}),
      workPacketId: assembly.workPacketId,
      approvalQueueReady: assembly.approvalQueueReady,
      contentAssetId,
      evidencePacketId: current.evidencePacketId ?? undefined,
      qualityMatrix: mergeQualityMatrix(qualityMatrix, { totalMs }),
    },
  });

  baeJobLog.terminal({
    jobId: current.id,
    topicId,
    status: 'COMPLETED',
    currentStep: ContentGenerationJobStep.COMPLETED,
    contentAssetId,
    workPacketId: assembly.workPacketId,
    warningCount: warnings.length,
    totalMs,
  });
}
