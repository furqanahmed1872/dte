import { describe, expect, test } from 'bun:test';
import { ContentGenerationJobType } from '../../models/enums';
import type { ContentGenerationJobRecord } from '../../models/content-generation-job.types';
import { processTopicDiscoverJob } from '../topic-discover.processor';

function discoveryJob(): ContentGenerationJobRecord {
  return {
    id: 'job-1',
    jobType: ContentGenerationJobType.TOPIC_DISCOVER,
    topicId: null,
    contentAssetId: null,
    requestedById: null,
    status: 'QUEUED',
    currentStep: 'QUEUED',
    payload: {} as ContentGenerationJobRecord['payload'],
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
  };
}

describe('processTopicDiscoverJob', () => {
  test('stores suggestions in job result on success', async () => {
    let terminalResult: Record<string, unknown> | undefined;

    const repo = {
      markRunning: async () => discoveryJob(),
      updateStep: async () => discoveryJob(),
      markTerminal: async (
        _id: string,
        status: string,
        input?: { result?: Record<string, unknown> },
      ) => {
        terminalResult = input?.result;
        return { ...discoveryJob(), status, result: input?.result ?? null };
      },
    };

    await processTopicDiscoverJob(discoveryJob(), {
      repo: repo as never,
      discover: async () => ({
        suggestions: [
          {
            title: 'Test topic',
            summary: 'Summary',
            suggestedFormat: 'BLOG' as const,
            categories: ['TAX_FEDERAL'],
            sourceRefs: [],
          },
        ],
        tiersScanned: ['T1', 'T5'],
        sourcesFetched: 2,
      }),
    });

    expect(terminalResult).toMatchObject({
      suggestions: [{ title: 'Test topic' }],
      tiersScanned: ['T1', 'T5'],
      sourcesFetched: 2,
    });
  });
});
