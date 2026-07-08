import type { ContentGenerationJob } from '@prisma/client';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../lib/prisma';
import {
  ContentGenerationJobStatus,
  ContentGenerationJobStep,
  ContentGenerationJobType,
} from '../models/enums';
import type {
  BlogGenerateJobPayload,
  ContentGenerateJobPayload,
  ContentGenerationJobRecord,
  ContentGenerationJobResult,
  JobStepUpdateInput,
} from '../models/content-generation-job.types';
import {
  parseJobPayload,
  parseJobResult,
  parseJobWarnings,
} from '../models/content-generation-job.types';

function toRecord(row: ContentGenerationJob): ContentGenerationJobRecord {
  return {
    id: row.id,
    jobType: row.jobType as ContentGenerationJobType,
    topicId: row.topicId,
    contentAssetId: row.contentAssetId,
    requestedById: row.requestedById,
    status: row.status as ContentGenerationJobStatus,
    currentStep: row.currentStep as ContentGenerationJobStep,
    payload: parseJobPayload(row.payload),
    result: parseJobResult(row.result),
    evidencePacketId: row.evidencePacketId,
    workPacketId: row.workPacketId,
    warnings: parseJobWarnings(row.warnings),
    errorMessage: row.errorMessage,
    attemptCount: row.attemptCount,
    lastHeartbeatAt: row.lastHeartbeatAt?.toISOString() ?? null,
    startedAt: row.startedAt?.toISOString() ?? null,
    finishedAt: row.finishedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class ContentGenerationJobRepository {
  async create(input: {
    jobType: ContentGenerationJobType;
    topicId?: string | null;
    requestedById?: string;
    payload: BlogGenerateJobPayload | Record<string, unknown>;
    contentAssetId?: string;
  }): Promise<ContentGenerationJobRecord> {
    const row = await prisma.contentGenerationJob.create({
      data: {
        jobType: input.jobType,
        topicId: input.topicId ?? null,
        requestedById: input.requestedById,
        contentAssetId: input.contentAssetId,
        status: ContentGenerationJobStatus.QUEUED,
        currentStep: ContentGenerationJobStep.QUEUED,
        payload: input.payload as unknown as Prisma.InputJsonValue,
        warnings: [],
      },
    });
    return toRecord(row);
  }

  async findById(id: string): Promise<ContentGenerationJobRecord | null> {
    const row = await prisma.contentGenerationJob.findUnique({ where: { id } });
    return row ? toRecord(row) : null;
  }

  async findActiveDiscoveryJob(): Promise<ContentGenerationJobRecord | null> {
    const row = await prisma.contentGenerationJob.findFirst({
      where: {
        jobType: ContentGenerationJobType.TOPIC_DISCOVER,
        status: { in: [ContentGenerationJobStatus.QUEUED, ContentGenerationJobStatus.RUNNING] },
      },
      orderBy: { createdAt: 'desc' },
    });
    return row ? toRecord(row) : null;
  }

  async findActiveByTopicAndType(
    topicId: string,
    jobType: ContentGenerationJobType,
  ): Promise<ContentGenerationJobRecord | null> {
    const row = await prisma.contentGenerationJob.findFirst({
      where: {
        topicId,
        jobType,
        status: { in: [ContentGenerationJobStatus.QUEUED, ContentGenerationJobStatus.RUNNING] },
      },
      orderBy: { createdAt: 'desc' },
    });
    return row ? toRecord(row) : null;
  }

  async findLatestByTopicAndType(
    topicId: string,
    jobType: ContentGenerationJobType,
  ): Promise<ContentGenerationJobRecord | null> {
    const row = await prisma.contentGenerationJob.findFirst({
      where: { topicId, jobType },
      orderBy: { updatedAt: 'desc' },
    });
    return row ? toRecord(row) : null;
  }

  async updateStep(id: string, input: JobStepUpdateInput): Promise<ContentGenerationJobRecord> {
    const now = new Date();
    const data: Prisma.ContentGenerationJobUpdateInput = {};

    if (input.currentStep !== undefined) data.currentStep = input.currentStep;
    if (input.status !== undefined) data.status = input.status;
    if (input.evidencePacketId !== undefined) data.evidencePacketId = input.evidencePacketId;
    if (input.contentAssetId !== undefined) data.contentAssetId = input.contentAssetId;
    if (input.workPacketId !== undefined) data.workPacketId = input.workPacketId;
    if (input.errorMessage !== undefined) data.errorMessage = input.errorMessage;
    if (input.warnings !== undefined) {
      data.warnings = input.warnings as unknown as Prisma.InputJsonValue;
    }
    if (input.result !== undefined) {
      data.result = input.result as unknown as Prisma.InputJsonValue;
    }
    if (input.heartbeat) {
      data.lastHeartbeatAt = now;
    }

    const row = await prisma.contentGenerationJob.update({
      where: { id },
      data,
    });
    return toRecord(row);
  }

  async markRunning(id: string): Promise<ContentGenerationJobRecord> {
    const now = new Date();
    const row = await prisma.contentGenerationJob.update({
      where: { id },
      data: {
        status: ContentGenerationJobStatus.RUNNING,
        startedAt: now,
        lastHeartbeatAt: now,
        attemptCount: { increment: 1 },
      },
    });
    return toRecord(row);
  }

  async markTerminal(
    id: string,
    status: ContentGenerationJobStatus,
    input?: {
      currentStep?: ContentGenerationJobStep;
      errorMessage?: string;
      result?: ContentGenerationJobResult;
      contentAssetId?: string;
      workPacketId?: string;
      evidencePacketId?: string;
      warnings?: string[];
    },
  ): Promise<ContentGenerationJobRecord> {
    const row = await prisma.contentGenerationJob.update({
      where: { id },
      data: {
        status,
        currentStep: input?.currentStep ?? ContentGenerationJobStep.COMPLETED,
        finishedAt: new Date(),
        errorMessage: input?.errorMessage,
        result: input?.result as unknown as Prisma.InputJsonValue | undefined,
        contentAssetId: input?.contentAssetId,
        workPacketId: input?.workPacketId,
        evidencePacketId: input?.evidencePacketId,
        warnings: input?.warnings as unknown as Prisma.InputJsonValue | undefined,
      },
    });
    return toRecord(row);
  }

  async findStaleRunning(olderThan: Date): Promise<ContentGenerationJobRecord[]> {
    const rows = await prisma.contentGenerationJob.findMany({
      where: {
        status: ContentGenerationJobStatus.RUNNING,
        OR: [{ lastHeartbeatAt: { lt: olderThan } }, { lastHeartbeatAt: null }],
      },
      orderBy: { updatedAt: 'asc' },
      take: 50,
    });
    return rows.map(toRecord);
  }

  /** Jobs created but never picked up by a worker (e.g. RabbitMQ publish failed after insert). */
  async findOrphanQueued(olderThan?: Date): Promise<ContentGenerationJobRecord[]> {
    const rows = await prisma.contentGenerationJob.findMany({
      where: {
        status: ContentGenerationJobStatus.QUEUED,
        startedAt: null,
        ...(olderThan ? { createdAt: { lt: olderThan } } : {}),
      },
      orderBy: { createdAt: 'asc' },
      take: 50,
    });
    return rows.map(toRecord);
  }

  async countQueueAhead(jobId: string, jobType: ContentGenerationJobType, createdAt: Date): Promise<number> {
    return prisma.contentGenerationJob.count({
      where: {
        id: { not: jobId },
        jobType,
        status: ContentGenerationJobStatus.QUEUED,
        createdAt: { lt: createdAt },
      },
    });
  }

  async requeueStale(id: string): Promise<ContentGenerationJobRecord> {
    const row = await prisma.contentGenerationJob.update({
      where: { id },
      data: {
        status: ContentGenerationJobStatus.QUEUED,
        errorMessage: 'Requeued after worker timeout',
        lastHeartbeatAt: null,
      },
    });
    return toRecord(row);
  }

  async resetAndRequeueBlocked(
    id: string,
    input: {
      payload: ContentGenerateJobPayload;
      currentStep: ContentGenerationJobStep;
      evidencePacketId?: string | null;
    },
  ): Promise<ContentGenerationJobRecord> {
    const row = await prisma.contentGenerationJob.update({
      where: { id },
      data: {
        status: ContentGenerationJobStatus.QUEUED,
        attemptCount: 0,
        currentStep: input.currentStep,
        payload: input.payload as unknown as Prisma.InputJsonValue,
        evidencePacketId: input.evidencePacketId,
        errorMessage: null,
        finishedAt: null,
        startedAt: null,
        lastHeartbeatAt: null,
        warnings: [],
      },
    });
    return toRecord(row);
  }

  async requeueForDraftRetry(
    id: string,
    input: {
      payload: ContentGenerateJobPayload;
      warnings: string[];
      currentStep: ContentGenerationJobStep;
      result?: ContentGenerationJobResult;
      evidencePacketId?: string | null;
    },
  ): Promise<ContentGenerationJobRecord> {
    const row = await prisma.contentGenerationJob.update({
      where: { id },
      data: {
        status: ContentGenerationJobStatus.QUEUED,
        currentStep: input.currentStep,
        payload: input.payload as unknown as Prisma.InputJsonValue,
        warnings: input.warnings as unknown as Prisma.InputJsonValue,
        result: input.result as unknown as Prisma.InputJsonValue | undefined,
        evidencePacketId: input.evidencePacketId,
        errorMessage: null,
        finishedAt: null,
        startedAt: null,
        lastHeartbeatAt: null,
      },
    });
    return toRecord(row);
  }

  async topicHasActiveDraft(topicId: string): Promise<boolean> {
    const existing = await prisma.contentAsset.findFirst({
      where: { topicId, archivedFlag: false },
      select: { id: true },
    });
    return Boolean(existing);
  }
}

export const contentGenerationJobRepository = new ContentGenerationJobRepository();
