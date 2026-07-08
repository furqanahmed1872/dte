import { describe, expect, it } from 'bun:test';
import type { GenerateDraftInput } from '../../models/content-generation.schema';
import {
  ContentPipelineService,
  type ContentPipelineDeps,
} from '../content-pipeline.service';

const topicId = 'topic-pipeline-test';
const reviewerId = 'user-1';

const baseInput: GenerateDraftInput = {
  contentType: 'BLOG',
  regenerate: false,
  refetchSources: false,
};

function createService(overrides: Partial<ContentPipelineDeps>) {
  const fetchSourcesForTopic = overrides.fetchSourcesForTopic ?? (async () => ({
    topicId,
    status: 'COMPLETED' as const,
    fetchLogs: [],
    evidencePacketId: 'evidence-1',
  }));

  const deps: ContentPipelineDeps = {
    fetchSourcesForTopic,
    topicHasActiveEvidence: overrides.topicHasActiveEvidence ?? (async () => true),
    getActiveEvidencePacket:
      overrides.getActiveEvidencePacket ??
      (async () => ({ id: 'evidence-1' } as Awaited<ReturnType<ContentPipelineDeps['getActiveEvidencePacket']>>)),
    runContentGenerationGraph:
      overrides.runContentGenerationGraph ??
      (async () => ({
        topicId,
        contentAssetId: 'asset-1',
        status: 'REVIEW_PENDING' as const,
        warnings: [],
      })),
    runWorkPacketPipeline:
      overrides.runWorkPacketPipeline ??
      (async () => ({
        workPacketId: 'wp-1',
        approvalQueueReady: true,
        warnings: [],
      })),
    generateAndPersistHeroImage:
      overrides.generateAndPersistHeroImage ??
      (async () => ({
        skipped: true,
        heroImageUrl: 'https://cdn.example.com/hero.jpg',
      })),
    generateAndPersistBannerImage:
      overrides.generateAndPersistBannerImage ??
      (async () => ({
        skipped: true,
        bannerImageUrl: 'https://cdn.example.com/banner.jpg',
      })),
    generateAndPersistBodyImages:
      overrides.generateAndPersistBodyImages ??
      (async () => ({
        generated: 0,
        warnings: [],
      })),
  };

  return new ContentPipelineService(deps);
}

describe('ContentPipelineService', () => {
  it('skips extraction when refetchSources is false and evidence exists', async () => {
    let fetchCalls = 0;
    const service = createService({
      fetchSourcesForTopic: async () => {
        fetchCalls += 1;
        return { topicId, status: 'COMPLETED', fetchLogs: [], evidencePacketId: 'evidence-1' };
      },
      topicHasActiveEvidence: async () => true,
    });

    const result = await service.run(topicId, baseInput, reviewerId);

    expect(fetchCalls).toBe(0);
    expect(result.contentAssetId).toBe('asset-1');
    expect(result.evidencePacketId).toBe('evidence-1');
  });

  it('runs extraction when refetchSources is false but no evidence exists', async () => {
    let fetchCalls = 0;
    const service = createService({
      fetchSourcesForTopic: async (_id, _reviewer, input) => {
        fetchCalls += 1;
        expect(input?.refetchSources).toBe(true);
        return { topicId, status: 'COMPLETED', fetchLogs: [], evidencePacketId: 'evidence-new' };
      },
      topicHasActiveEvidence: async () => false,
    });

    const result = await service.run(topicId, baseInput, reviewerId);

    expect(fetchCalls).toBe(1);
    expect(result.evidencePacketId).toBe('evidence-new');
  });

  it('runs extraction when refetchSources is true even if evidence exists', async () => {
    let fetchCalls = 0;
    const service = createService({
      fetchSourcesForTopic: async () => {
        fetchCalls += 1;
        return { topicId, status: 'COMPLETED', fetchLogs: [], evidencePacketId: 'evidence-refetch' };
      },
      topicHasActiveEvidence: async () => true,
    });

    await service.run(topicId, { ...baseInput, refetchSources: true }, reviewerId);

    expect(fetchCalls).toBe(1);
  });

  it('does not draft when extraction is blocked', async () => {
    let draftCalls = 0;
    const service = createService({
      topicHasActiveEvidence: async () => false,
      fetchSourcesForTopic: async () => ({
        topicId,
        status: 'BLOCKED',
        fetchLogs: [],
        blockedReason: 'No sources',
      }),
      runContentGenerationGraph: async () => {
        draftCalls += 1;
        return {
          topicId,
          contentAssetId: 'asset-1',
          status: 'REVIEW_PENDING',
          warnings: [],
        };
      },
    });

    const result = await service.run(topicId, baseInput, reviewerId);

    expect(draftCalls).toBe(0);
    expect(result.status).toBe('BLOCKED');
    expect(result.phase).toBe('EXTRACTING');
    expect(result.blockedReason).toBe('No sources');
  });

  it('runs work packet when reviewerId is present and draft succeeds', async () => {
    let packetCalls = 0;
    const service = createService({
      runWorkPacketPipeline: async (input) => {
        packetCalls += 1;
        expect(input.contentAssetId).toBe('asset-1');
        return { workPacketId: 'wp-99', approvalQueueReady: true, warnings: [] };
      },
    });

    const result = await service.run(topicId, baseInput, reviewerId);

    expect(packetCalls).toBe(1);
    expect(result.status).toBe('APPROVAL_PENDING');
    expect(result.workPacketId).toBe('wp-99');
    expect(result.approvalQueueReady).toBe(true);
  });

  it('returns DRAFTING phase when draft graph is blocked', async () => {
    const service = createService({
      runContentGenerationGraph: async () => ({
        topicId,
        contentAssetId: '',
        status: 'BLOCKED',
        warnings: ['low grounding'],
        blockedReason: 'Grounding too low',
      }),
    });

    const result = await service.run(topicId, baseInput, reviewerId);

    expect(result.phase).toBe('DRAFTING');
    expect(result.blockedReason).toBe('Grounding too low');
  });

  it('evidence phase invokes checkpoint steps', async () => {
    const steps: string[] = [];
    const service = createService({
      topicHasActiveEvidence: async () => false,
    });

    await service.runEvidencePhase(
      { topicId, reviewerId, refetchSources: true },
      {
        onStep: async (step) => {
          steps.push(step);
        },
      },
    );

    expect(steps).toContain('SOURCES_SELECTING');
    expect(steps).toContain('EVIDENCE_READY');
  });

  it('hero image phase checkpoints GENERATING_IMAGE', async () => {
    const steps: string[] = [];
    const service = createService({
      generateAndPersistHeroImage: async () => ({
        skipped: false,
        heroImageUrl: 'https://cdn.example.com/hero.jpg',
      }),
    });

    const result = await service.runHeroImagePhase(
      { contentAssetId: 'asset-1', regenerate: false },
      {
        onStep: async (step) => {
          steps.push(step);
        },
      },
    );

    expect(steps).toContain('GENERATING_IMAGE');
    expect(result.heroImageUrl).toBe('https://cdn.example.com/hero.jpg');
  });
});
