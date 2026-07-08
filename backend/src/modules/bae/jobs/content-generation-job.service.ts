import { ConflictError, NotFoundError } from '../../../errors/app-error';
import type { GenerateDraftInput } from '../models/content-generation.schema';
import type { GenerationStatusDto } from '../models/content-generation.types';
import {
  ContentGenerationJobType,
  ContentGenerationJobStatus,
  ContentGenerationJobStep,
} from '../models/enums';
import type { ContentGenerationJobRecord, ContentGenerateJobPayload } from '../models/content-generation-job.types';
import {
  contentGenerationJobRepository,
  type ContentGenerationJobRepository,
} from '../repositories/content-generation-job.repository';
import { getJobPublisher, type JobPublisher } from './job-publisher';
import { dispatchContentGenerationJob } from './job-dispatch';
import { buildJobStepLabel } from './job-status-label';
import { env } from '../../../config/env';
import { prisma } from '../../../lib/prisma';
import { baeJobLog } from '../utils/pipeline-logger';
import { classifyLlmError } from '../utils/llm-error';
import { isRecoverableDraftBlockReason } from '../utils/draft-retry.policy';

function jobTypeForContentType(contentType: string): ContentGenerationJobType {
  if (contentType === 'WEBINAR') return ContentGenerationJobType.WEBINAR_GENERATE;
  return ContentGenerationJobType.BLOG_GENERATE;
}

function contentTypeLabel(contentType: string): string {
  return contentType === 'WEBINAR' ? 'webinar' : 'blog';
}

function mapJobStatus(job: ContentGenerationJobRecord): GenerationStatusDto['status'] {
  if (job.status === ContentGenerationJobStatus.QUEUED) return 'PENDING';
  if (job.status === ContentGenerationJobStatus.COMPLETED) return 'COMPLETED';
  if (job.status === ContentGenerationJobStatus.BLOCKED) return 'BLOCKED';
  if (job.status === ContentGenerationJobStatus.FAILED) return 'FAILED';
  return 'RUNNING';
}

async function toGenerationStatus(
  job: ContentGenerationJobRecord | null,
  topicId: string | null | undefined,
  repo: ContentGenerationJobRepository,
): Promise<GenerationStatusDto> {
  if (!job) {
    return {
      topicId: topicId ?? undefined,
      status: 'IDLE',
      warnings: [],
      regenerate: false,
    };
  }

  const queueAhead =
    job.status === ContentGenerationJobStatus.QUEUED
      ? await repo.countQueueAhead(job.id, job.jobType, new Date(job.createdAt))
      : 0;

  const discoveryResult =
    job.jobType === ContentGenerationJobType.TOPIC_DISCOVER && job.result
      ? {
          suggestions: job.result.suggestions,
          tiersScanned: job.result.tiersScanned,
          sourcesFetched: job.result.sourcesFetched,
        }
      : undefined;

  return {
    jobId: job.id,
    topicId: job.topicId,
    jobType: job.jobType,
    status: mapJobStatus(job),
    currentStep: job.currentStep,
    stepLabel: buildJobStepLabel(job, queueAhead),
    phase: mapStepToLegacyPhase(job.currentStep),
    startedAt: job.startedAt ?? undefined,
    finishedAt: job.finishedAt ?? undefined,
    contentAssetId: job.contentAssetId ?? job.result?.contentAssetId,
    evidencePacketId: job.evidencePacketId ?? job.result?.evidencePacketId,
    workPacketId: job.workPacketId ?? job.result?.workPacketId,
    warnings: job.warnings,
    errorMessage: job.errorMessage ?? undefined,
    errorCode: classifyLlmError(job.errorMessage) ?? undefined,
    regenerate: job.payload.regenerate ?? false,
    attemptCount: job.attemptCount,
    maxAttempts: env.JOB_MAX_ATTEMPTS,
    queueAhead: queueAhead > 0 ? queueAhead : undefined,
    result: discoveryResult,
  };
}

function mapStepToLegacyPhase(
  step: ContentGenerationJobRecord['currentStep'],
): GenerationStatusDto['phase'] {
  if (step === 'SOURCES_SELECTING' || step === 'SOURCES_SELECTED' || step === 'EXTRACTING' || step === 'EVIDENCE_READY') {
    return 'EXTRACTING';
  }
  if (step === 'DRAFTING' || step === 'DRAFT_SAVED') return 'DRAFTING';
  if (step === 'ASSEMBLING') return 'ASSEMBLING';
  return undefined;
}

export class ContentGenerationJobService {
  constructor(
    private readonly repo: ContentGenerationJobRepository = contentGenerationJobRepository,
    private readonly publisher: JobPublisher = getJobPublisher(),
  ) {}

  async retryBlockedGeneration(
    topicId: string,
    input: GenerateDraftInput,
    requestedById?: string,
  ): Promise<{ jobId: string; status: 'QUEUED' }> {
    const jobType = jobTypeForContentType(input.contentType);
    const label = contentTypeLabel(input.contentType);

    const active = await this.repo.findActiveByTopicAndType(topicId, jobType);
    if (active) {
      throw new ConflictError(`A ${label} generation job is already queued or running for this topic`);
    }

    const latest = await this.repo.findLatestByTopicAndType(topicId, jobType);
    const recoverable =
      latest &&
      (latest.status === ContentGenerationJobStatus.BLOCKED ||
        latest.status === ContentGenerationJobStatus.FAILED) &&
      isRecoverableDraftBlockReason(latest.errorMessage);

    if (!recoverable || !latest) {
      return this.enqueueContentGenerate(
        topicId,
        { ...input, refetchSources: input.refetchSources ?? true },
        requestedById,
      );
    }

    const isRegenerate = Boolean(input.regenerate && input.contentAssetId);
    if (!isRegenerate && (await this.repo.topicHasActiveDraft(topicId))) {
      throw new ConflictError(
        'This topic already has a draft — use Content Queue to regenerate',
      );
    }

    const payload: ContentGenerateJobPayload = {
      contentType: input.contentType,
      regenerate: input.regenerate ?? false,
      refetchSources: input.refetchSources ?? true,
      contentAssetId: input.contentAssetId,
      lastGroundingPct: latest.payload.lastGroundingPct,
      lastBlockedReason: latest.errorMessage?.slice(0, 500),
    };

    const resumed = await this.repo.resetAndRequeueBlocked(latest.id, {
      payload,
      currentStep: latest.evidencePacketId
        ? ContentGenerationJobStep.EVIDENCE_READY
        : ContentGenerationJobStep.QUEUED,
      evidencePacketId: latest.evidencePacketId,
    });

    await dispatchContentGenerationJob(
      {
        v: 1,
        jobId: resumed.id,
        jobType: resumed.jobType,
        topicId: resumed.topicId,
        createdAt: resumed.createdAt,
      },
      this.publisher,
    );

    baeJobLog.enqueued({
      jobId: resumed.id,
      topicId: resumed.topicId,
      jobType: resumed.jobType,
      regenerate: payload.regenerate,
      requestedById,
      contentAssetId: input.contentAssetId,
    });

    return { jobId: resumed.id, status: 'QUEUED' };
  }

  async enqueueContentGenerate(
    topicId: string,
    input: GenerateDraftInput,
    requestedById?: string,
  ): Promise<{ jobId: string; status: 'QUEUED' }> {
    const jobType = jobTypeForContentType(input.contentType);
    const label = contentTypeLabel(input.contentType);

    const active = await this.repo.findActiveByTopicAndType(topicId, jobType);
    if (active) {
      throw new ConflictError(`A ${label} generation job is already queued or running for this topic`);
    }

    const isRegenerate = Boolean(input.regenerate && input.contentAssetId);
    if (!isRegenerate && (await this.repo.topicHasActiveDraft(topicId))) {
      throw new ConflictError(
        'This topic already has a draft — use Content Queue to regenerate',
      );
    }

    const payload: ContentGenerateJobPayload = {
      contentType: input.contentType,
      regenerate: input.regenerate ?? false,
      refetchSources: input.refetchSources ?? false,
      contentAssetId: input.contentAssetId,
    };

    const job = await this.repo.create({
      jobType,
      topicId,
      requestedById,
      payload,
      contentAssetId: input.contentAssetId,
    });

    await dispatchContentGenerationJob(
      {
        v: 1,
        jobId: job.id,
        jobType: job.jobType,
        topicId: job.topicId,
        createdAt: job.createdAt,
      },
      this.publisher,
    );

    baeJobLog.enqueued({
      jobId: job.id,
      topicId: job.topicId,
      jobType: job.jobType,
      regenerate: payload.regenerate,
      requestedById,
      contentAssetId: input.contentAssetId,
    });

    return { jobId: job.id, status: 'QUEUED' };
  }

  async enqueueBlogGenerate(
    topicId: string,
    input: GenerateDraftInput,
    requestedById?: string,
  ): Promise<{ jobId: string; status: 'QUEUED' }> {
    return this.enqueueContentGenerate(
      topicId,
      { ...input, contentType: input.contentType ?? 'BLOG' },
      requestedById,
    );
  }

  async enqueueTopicDiscovery(requestedById?: string): Promise<{ jobId: string; status: 'QUEUED' }> {
    const active = await this.repo.findActiveDiscoveryJob();
    if (active) {
      return { jobId: active.id, status: 'QUEUED' };
    }

    const job = await this.repo.create({
      jobType: ContentGenerationJobType.TOPIC_DISCOVER,
      topicId: null,
      requestedById,
      payload: {},
    });

    await dispatchContentGenerationJob(
      {
        v: 1,
        jobId: job.id,
        jobType: job.jobType,
        topicId: null,
        createdAt: job.createdAt,
      },
      this.publisher,
    );

    baeJobLog.enqueued({
      jobId: job.id,
      topicId: null,
      jobType: job.jobType,
      regenerate: false,
      requestedById,
      contentAssetId: undefined,
    });

    return { jobId: job.id, status: 'QUEUED' };
  }

  async getJobById(jobId: string): Promise<GenerationStatusDto> {
    const job = await this.repo.findById(jobId);
    if (!job) throw new NotFoundError('Generation job not found');
    return toGenerationStatus(job, job.topicId, this.repo);
  }

  async getLatestContentStatus(topicId: string): Promise<GenerationStatusDto> {
    const topic = await prisma.topic.findUnique({
      where: { id: topicId },
      select: { topicType: true },
    });
    const jobType =
      topic?.topicType === 'WEBINAR'
        ? ContentGenerationJobType.WEBINAR_GENERATE
        : ContentGenerationJobType.BLOG_GENERATE;
    const job = await this.repo.findLatestByTopicAndType(topicId, jobType);
    return toGenerationStatus(job, topicId, this.repo);
  }

  async getLatestBlogStatus(topicId: string): Promise<GenerationStatusDto> {
    return this.getLatestContentStatus(topicId);
  }
}

export const contentGenerationJobService = new ContentGenerationJobService();
