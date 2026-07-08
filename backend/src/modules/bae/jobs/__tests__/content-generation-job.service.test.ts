import { describe, expect, it } from 'bun:test';
import { ContentGenerationJobService } from '../content-generation-job.service';
import { ContentGenerationJobType, ContentGenerationJobStatus, ContentGenerationJobStep } from '../../models/enums';
import type { ContentGenerationJobRecord } from '../../models/content-generation-job.types';
import type { ContentGenerationJobRepository } from '../../repositories/content-generation-job.repository';
import type { JobPublisher } from '../job-publisher';

function makeJob(overrides: Partial<ContentGenerationJobRecord> = {}): ContentGenerationJobRecord {
  return {
    id: 'job-1',
    jobType: ContentGenerationJobType.BLOG_GENERATE,
    topicId: 'topic-1',
    contentAssetId: null,
    requestedById: 'user-1',
    status: ContentGenerationJobStatus.QUEUED,
    currentStep: ContentGenerationJobStep.QUEUED,
    payload: { contentType: 'BLOG', regenerate: false, refetchSources: true },
    result: null,
    evidencePacketId: null,
    workPacketId: null,
    warnings: [],
    errorMessage: null,
    attemptCount: 0,
    lastHeartbeatAt: null,
    startedAt: null,
    finishedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('ContentGenerationJobService', () => {
  it('rejects duplicate active jobs for same topic', async () => {
    const repo: Partial<ContentGenerationJobRepository> = {
      findActiveByTopicAndType: async () => makeJob({ status: ContentGenerationJobStatus.RUNNING }),
    };
    const publisher: JobPublisher = { publish: async () => {}, close: async () => {} };
    const service = new ContentGenerationJobService(repo as ContentGenerationJobRepository, publisher);

    await expect(
      service.enqueueBlogGenerate('topic-1', { contentType: 'BLOG', regenerate: false, refetchSources: true }, 'user-1'),
    ).rejects.toThrow(/already queued or running/i);
  });

  it('creates job and publishes rabbit message', async () => {
    const published: unknown[] = [];
    const repo: Partial<ContentGenerationJobRepository> = {
      findActiveByTopicAndType: async () => null,
      topicHasActiveDraft: async () => false,
      create: async () => makeJob(),
    };
    const publisher: JobPublisher = {
      publish: async (msg) => {
        published.push(msg);
      },
      close: async () => {},
    };
    const service = new ContentGenerationJobService(repo as ContentGenerationJobRepository, publisher);

    const result = await service.enqueueBlogGenerate(
      'topic-1',
      { contentType: 'BLOG', regenerate: false, refetchSources: true },
      'user-1',
    );

    expect(result.status).toBe('QUEUED');
    expect(published).toHaveLength(1);
    expect((published[0] as { jobType: string }).jobType).toBe(ContentGenerationJobType.BLOG_GENERATE);
  });
});
