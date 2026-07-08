import { describe, expect, mock, test } from 'bun:test';
import {
  ContentGenerationJobStatus,
  ContentGenerationJobStep,
  ContentGenerationJobType,
} from '../../models/enums';
import type { ContentGenerationJobRecord } from '../../models/content-generation-job.types';

const ASSET_ID = '8aff2342-b122-4c28-ae36-19acb7ea6065';
const TOPIC_ID = '7c05d60c-8460-4c05-b377-ad3f2bf56ca0';

mock.module('../../../../lib/prisma', () => ({
  prisma: {
    contentAsset: {
      findUnique: async () => ({ id: ASSET_ID, versionNumber: 2, heroImageUrl: null }),
    },
    topic: {
      findUnique: async () => ({ id: TOPIC_ID, status: 'REVIEW_PENDING' }),
    },
  },
}));

mock.module('../../services/blog-image-meta-sync.service', () => ({
  ensureBlogImageMetasForGeneration: async () => 5,
  syncBlogImageMetasForAsset: async () => ({ rowCount: 5, strippedBody: false }),
}));

mock.module('../../services/blog-image-retry.service', () => ({
  retryMissingBlogImages: async () => ({
    audited: [],
    retriedHero: false,
    retriedBanner: false,
    retriedBodyCount: 0,
    warnings: [],
  }),
}));

mock.module('../../services/topic-lifecycle-sync.service', () => ({
  syncTopicLifecycleAfterGeneration: async () => [],
}));

const dispatchContentGenerationJob = mock(async () => {});

mock.module('../job-dispatch', () => ({
  dispatchContentGenerationJob,
}));

const { processBlogGenerateJob } = await import('../blog-generate.processor');

function makeJob(patch: Partial<ContentGenerationJobRecord>): ContentGenerationJobRecord {
  return {
    id: 'job-regen-1',
    jobType: ContentGenerationJobType.BLOG_GENERATE,
    topicId: TOPIC_ID,
    contentAssetId: ASSET_ID,
    requestedById: 'user-1',
    status: ContentGenerationJobStatus.QUEUED,
    currentStep: ContentGenerationJobStep.QUEUED,
    payload: {
      contentType: 'BLOG',
      regenerate: true,
      refetchSources: true,
      contentAssetId: ASSET_ID,
    },
    result: null,
    evidencePacketId: 'evidence-1',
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

function makeRunningRepo(initial: ContentGenerationJobRecord, extras: Record<string, unknown> = {}) {
  let current = initial;
  return {
    findById: async (id: string) => (id === current.id ? current : null),
    markRunning: async (id: string) => {
      current = {
        ...current,
        id,
        status: ContentGenerationJobStatus.RUNNING,
        attemptCount: current.attemptCount + 1,
      };
      return current;
    },
    updateStep: async (_id: string, patch: Record<string, unknown>) => {
      current = {
        ...current,
        status: ContentGenerationJobStatus.RUNNING,
        currentStep:
          (patch.currentStep as ContentGenerationJobStep) ?? current.currentStep,
        contentAssetId:
          typeof patch.contentAssetId === 'string' ? patch.contentAssetId : current.contentAssetId,
      };
      return current;
    },
    markTerminal: async () => {
      current = { ...current, status: ContentGenerationJobStatus.COMPLETED };
      return current;
    },
    requeueForDraftRetry: async (_id: string, patch: Record<string, unknown>) => {
      current = {
        ...current,
        status: ContentGenerationJobStatus.QUEUED,
        payload: (patch.payload as ContentGenerationJobRecord['payload']) ?? current.payload,
        warnings: (patch.warnings as string[]) ?? current.warnings,
        currentStep:
          (patch.currentStep as ContentGenerationJobStep) ?? current.currentStep,
      };
      return current;
    },
    ...extras,
  };
}

function makeImagePhases(overrides: Record<string, unknown> = {}) {
  return {
    runHeroImagePhase: async () => ({
      heroImageUrl: 'https://cdn.example.com/hero.jpg',
      warnings: [] as string[],
    }),
    runBannerImagePhase: async () => ({
      bannerImageUrl: 'https://cdn.example.com/banner.jpg',
      warnings: [] as string[],
    }),
    runBodyImagesPhase: async () => ({
      generated: 0,
      warnings: [] as string[],
    }),
    ...overrides,
  };
}

describe('processBlogGenerateJob regenerate', () => {
  test('does not skip draft phase when job already has contentAssetId', async () => {
    const runDraftPhase = mock(async () => ({
      status: 'REVIEW_PENDING' as const,
      contentAssetId: ASSET_ID,
      warnings: [],
    }));

    const job = makeJob({});
    const repo = makeRunningRepo(job);

    const pipeline = {
      runEvidencePhase: async () => ({
        status: 'COMPLETED' as const,
        evidencePacketId: 'evidence-1',
      }),
      runDraftPhase,
      ...makeImagePhases(),
      runAssemblyPhase: async () => ({
        workPacketId: 'wp-1',
        approvalQueueReady: true,
        warnings: [],
      }),
    };

    await processBlogGenerateJob(job, {
      repo: repo as never,
      pipeline: pipeline as never,
      getContentAssetHeroUrl: async () => null,
    });

    expect(runDraftPhase).toHaveBeenCalledTimes(1);
    const draftInput = runDraftPhase.mock.calls[0]?.[0] as { skipIfContentAssetId?: string };
    expect(draftInput.skipIfContentAssetId).toBeUndefined();
    expect(draftInput.regenerate).toBe(true);
  });
});

describe('processBlogGenerateJob draft retry', () => {
  test('requeues instead of blocking on recoverable grounding failure', async () => {
    const markTerminal = mock(async () => ({}));
    const runDraftPhase = mock(async () => ({
      status: 'BLOCKED' as const,
      blockedReason:
        'Draft failed grounding check (33% of source fragments match excerpts; need ≥60%)',
      warnings: ['Low grounding'],
      draftQuality: { groundingPct: 33, groundedFragments: 1, totalFragments: 3, llmAttempts: 4 },
    }));

    const job = makeJob({
      payload: { contentType: 'BLOG', regenerate: false, refetchSources: true },
      currentStep: ContentGenerationJobStep.QUEUED,
      contentAssetId: null,
      attemptCount: 0,
    });
    const repo = makeRunningRepo(job, { markTerminal });

    const pipeline = {
      runEvidencePhase: async () => ({
        status: 'COMPLETED' as const,
        evidencePacketId: 'evidence-1',
      }),
      runDraftPhase,
    };

    await processBlogGenerateJob(job, {
      repo: repo as never,
      pipeline: pipeline as never,
      getContentAssetHeroUrl: async () => null,
    });

    expect(markTerminal).not.toHaveBeenCalled();
    expect(dispatchContentGenerationJob).toHaveBeenCalledTimes(1);
    const draftInput = runDraftPhase.mock.calls[0]?.[0] as {
      minGroundingPct?: number;
      jobAttempt?: number;
    };
    expect(draftInput.minGroundingPct).toBe(60);
    expect(draftInput.jobAttempt).toBe(1);
  });
});

describe('processBlogGenerateJob hero image phase', () => {
  test('runs hero, banner, body, and retry before assembly', async () => {
    const runHeroImagePhase = mock(async () => ({
      heroImageUrl: 'https://cdn.example.com/hero.jpg',
      warnings: [] as string[],
    }));
    const runBannerImagePhase = mock(async () => ({
      bannerImageUrl: 'https://cdn.example.com/banner.jpg',
      warnings: [] as string[],
    }));
    const runBodyImagesPhase = mock(async () => ({
      generated: 2,
      warnings: [] as string[],
    }));

    const job = makeJob({
      payload: { contentType: 'BLOG', regenerate: false, refetchSources: true },
      currentStep: ContentGenerationJobStep.QUEUED,
      contentAssetId: null,
    });
    const repo = makeRunningRepo(job);

    const pipeline = {
      runEvidencePhase: async () => ({
        status: 'COMPLETED' as const,
        evidencePacketId: 'evidence-1',
      }),
      runDraftPhase: async () => ({
        status: 'REVIEW_PENDING' as const,
        contentAssetId: ASSET_ID,
        warnings: [],
      }),
      runHeroImagePhase,
      runBannerImagePhase,
      runBodyImagesPhase,
      runAssemblyPhase: async () => ({
        workPacketId: 'wp-1',
        approvalQueueReady: true,
        warnings: [],
      }),
    };

    await processBlogGenerateJob(job, {
      repo: repo as never,
      pipeline: pipeline as never,
      getContentAssetHeroUrl: async () => null,
    });

    expect(runHeroImagePhase).toHaveBeenCalledTimes(1);
    expect(runBannerImagePhase).toHaveBeenCalledTimes(1);
    expect(runBodyImagesPhase).toHaveBeenCalledTimes(1);

    const heroInput = runHeroImagePhase.mock.calls[0]?.[0] as {
      contentAssetId: string;
      regenerate: boolean;
      skipIfHeroImageUrl?: string;
    };
    expect(heroInput.contentAssetId).toBe(ASSET_ID);
    expect(heroInput.regenerate).toBe(false);
    expect(heroInput.skipIfHeroImageUrl).toBeUndefined();
  });
});
