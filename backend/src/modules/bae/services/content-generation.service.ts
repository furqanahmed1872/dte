import { NotFoundError } from '../../../errors/app-error';
import type { GenerateDraftInput } from '../models/content-generation.schema';
import type { GenerateDraftResultDto, GenerationStatusDto } from '../models/content-generation.types';
import {
  contentGenerationRepository,
  ContentGenerationRepository,
} from '../repositories/content-generation.repository';
import type { ContentQueueQuery } from '../models/content-generation.schema';
import { contentGenerationJobService } from '../jobs/content-generation-job.service';
import { contentVersionService } from './content-version.service';
import { contentSectionRegenerateService } from './content-section-regenerate.service';
import { runWorkPacketPipeline } from '../agents/work-packet/work-packet-pipeline';
import type { RegenerateSectionInput, RollbackVersionInput } from '../models/content-generation.schema';
import { ContentGenerationJobType } from '../models/enums';
import { syncBlogImageMetasForAsset } from './blog-image-meta-sync.service';
import { getContentHeroImageData } from './content-hero-image-data.service';

export class ContentGenerationService {
  constructor(private readonly repo: ContentGenerationRepository = contentGenerationRepository) {}

  listTopics(limit = 100) {
    return this.repo.listTopics(limit).then(async (rows) =>
      Promise.all(
        rows.map(async (row) => {
          const jobStatus = await contentGenerationJobService.getLatestContentStatus(row.id);
          return {
            ...row,
            generationStatus: jobStatus.status,
            generationJobId: jobStatus.jobId,
            generationStepLabel: jobStatus.stepLabel,
            generationAttemptCount: jobStatus.attemptCount,
            generationQueueAhead: jobStatus.queueAhead,
            generationErrorMessage: jobStatus.errorMessage,
          };
        }),
      ),
    );
  }

  listQueue(query: ContentQueueQuery) {
    return this.repo.listQueue(query);
  }

  async getContentDetail(id: string) {
    let detail = await this.repo.getById(id);
    if (!detail) throw new NotFoundError('Content asset not found');

    if (!detail.images.length) {
      await syncBlogImageMetasForAsset(id);
      detail = await this.repo.getById(id);
      if (!detail) throw new NotFoundError('Content asset not found');
    }

    const versions = await contentVersionService.listVersions(id);
    return { ...detail, versions };
  }

  getHeroImageData(contentAssetId: string) {
    return getContentHeroImageData(contentAssetId);
  }

  async rollbackVersion(
    contentAssetId: string,
    input: RollbackVersionInput,
    reviewerId?: string,
  ) {
    const result = await contentVersionService.rollbackToVersion({
      contentAssetId,
      targetVersionNumber: input.targetVersion,
      createdById: reviewerId,
    });

    const asset = await this.repo.findAssetTopicId(contentAssetId);
    if (reviewerId && asset) {
      try {
        await runWorkPacketPipeline({
          topicId: asset.topicId,
          contentAssetId,
          reviewerId,
        });
      } catch {
        // best-effort work packet refresh after rollback
      }
    }

    return {
      contentAssetId,
      versionNumber: result.versionNumber,
      restoredFromVersion: input.targetVersion,
    };
  }

  async regenerateSection(
    contentAssetId: string,
    input: RegenerateSectionInput,
    reviewerId?: string,
  ) {
    return contentSectionRegenerateService.regenerateSection(
      contentAssetId,
      input,
      reviewerId,
    );
  }

  getGenerationStatus(topicId: string): Promise<GenerationStatusDto> {
    return contentGenerationJobService.getLatestContentStatus(topicId);
  }

  getJobStatus(jobId: string): Promise<GenerationStatusDto> {
    return contentGenerationJobService.getJobById(jobId);
  }

  async generateDraft(
    topicId: string,
    input: GenerateDraftInput,
    reviewerId?: string,
  ): Promise<GenerateDraftResultDto> {
    const enqueued = await contentGenerationJobService.enqueueContentGenerate(
      topicId,
      input,
      reviewerId,
    );

    return {
      topicId,
      jobId: enqueued.jobId,
      status: 'QUEUED',
      warnings: [],
    };
  }

  async retryGeneration(
    topicId: string,
    input: GenerateDraftInput,
    reviewerId?: string,
  ): Promise<GenerateDraftResultDto> {
    const enqueued = await contentGenerationJobService.retryBlockedGeneration(
      topicId,
      input,
      reviewerId,
    );

    return {
      topicId,
      jobId: enqueued.jobId,
      status: 'QUEUED',
      warnings: [],
    };
  }
}

export const contentGenerationService = new ContentGenerationService();

// Re-export for typing in repositories
export { ContentGenerationJobType };
