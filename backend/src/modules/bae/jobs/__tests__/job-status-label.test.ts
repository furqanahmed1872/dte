import { describe, expect, test } from 'bun:test';
import { buildJobStepLabel } from '../job-status-label';
import { ContentGenerationJobStatus, ContentGenerationJobStep, ContentGenerationJobType } from '../../models/enums';
import type { ContentGenerationJobRecord } from '../../models/content-generation-job.types';

function makeJob(
  patch: Partial<ContentGenerationJobRecord>,
): ContentGenerationJobRecord {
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
    ...patch,
  };
}

describe('buildJobStepLabel', () => {
  test('uses generic label while queued', () => {
    expect(buildJobStepLabel(makeJob({}), 3)).toBe('Generating draft…');
  });

  test('uses webinar staging labels while running', () => {
    const label = buildJobStepLabel(
      makeJob({
        jobType: ContentGenerationJobType.WEBINAR_GENERATE,
        status: ContentGenerationJobStatus.RUNNING,
        currentStep: ContentGenerationJobStep.DRAFTING,
        payload: { contentType: 'WEBINAR', regenerate: false, refetchSources: true },
      }),
      0,
    );
    expect(label).toBe('Writing webinar script…');
  });

  test('uses generic label while running blog jobs', () => {
    const label = buildJobStepLabel(
      makeJob({
        status: ContentGenerationJobStatus.RUNNING,
        currentStep: ContentGenerationJobStep.DRAFTING,
        attemptCount: 2,
      }),
      0,
    );
    expect(label).toBe('Generating draft…');
  });

  test('uses finishing label near completion', () => {
    const label = buildJobStepLabel(
      makeJob({
        status: ContentGenerationJobStatus.RUNNING,
        currentStep: ContentGenerationJobStep.ASSEMBLING,
      }),
      0,
    );
    expect(label).toBe('Finishing draft…');
  });
});
