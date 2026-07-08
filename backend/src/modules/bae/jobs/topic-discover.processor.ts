import {
  ContentGenerationJobStatus,
  ContentGenerationJobStep,
  ContentGenerationJobType,
} from '../models/enums';
import type { ContentGenerationJobRecord, ContentGenerationJobResult } from '../models/content-generation-job.types';
import type { TopicDiscoveryJobResult } from '../models/topic-discovery.schema';
import {
  contentGenerationJobRepository,
  type ContentGenerationJobRepository,
} from '../repositories/content-generation-job.repository';
import { topicDiscoveryService } from '../services/topic-discovery.service';
import { baeJobLog } from '../utils/pipeline-logger';
import { classifyLlmError, normalizeLlmBlockedReason } from '../utils/llm-error';
import { recordLlmJobError } from '../services/openrouter-status.service';

export type TopicDiscoverProcessorDeps = {
  repo: ContentGenerationJobRepository;
  discover: typeof topicDiscoveryService.discover;
};

const defaultDeps: TopicDiscoverProcessorDeps = {
  repo: contentGenerationJobRepository,
  discover: topicDiscoveryService.discover.bind(topicDiscoveryService),
};

export async function processTopicDiscoverJob(
  job: ContentGenerationJobRecord,
  deps: TopicDiscoverProcessorDeps = defaultDeps,
): Promise<void> {
  if (job.jobType !== ContentGenerationJobType.TOPIC_DISCOVER) {
    throw new Error(`Unexpected job type for topic discover processor: ${job.jobType}`);
  }

  if (
    job.status === ContentGenerationJobStatus.COMPLETED ||
    job.status === ContentGenerationJobStatus.BLOCKED ||
    job.status === ContentGenerationJobStatus.FAILED
  ) {
    return;
  }

  await deps.repo.markRunning(job.id);

  try {
    await deps.repo.updateStep(job.id, {
      currentStep: ContentGenerationJobStep.SOURCES_SELECTING,
      heartbeat: true,
    });

    await deps.repo.updateStep(job.id, {
      currentStep: ContentGenerationJobStep.EXTRACTING,
      heartbeat: true,
    });

    await deps.repo.updateStep(job.id, {
      currentStep: ContentGenerationJobStep.DRAFTING,
      heartbeat: true,
    });

    const result: TopicDiscoveryJobResult = await deps.discover();

    await deps.repo.markTerminal(job.id, ContentGenerationJobStatus.COMPLETED, {
      currentStep: ContentGenerationJobStep.COMPLETED,
      result: result as ContentGenerationJobResult,
    });

    baeJobLog.terminal({
      jobId: job.id,
      topicId: job.topicId,
      status: 'COMPLETED',
      currentStep: ContentGenerationJobStep.COMPLETED,
      contentAssetId: null,
      errorMessage: null,
      warningCount: 0,
    });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    const normalized = normalizeLlmBlockedReason(errorMessage);
    const code = classifyLlmError(errorMessage) ?? classifyLlmError(normalized);
    recordLlmJobError(code);

    const status =
      /not configured|no approved|no registry|could not fetch/i.test(normalized)
        ? ContentGenerationJobStatus.BLOCKED
        : ContentGenerationJobStatus.FAILED;

    await deps.repo.markTerminal(job.id, status, {
      currentStep: ContentGenerationJobStep.EXTRACTING,
      errorMessage: normalized,
    });

    baeJobLog.terminal({
      jobId: job.id,
      topicId: job.topicId,
      status: status === ContentGenerationJobStatus.BLOCKED ? 'BLOCKED' : 'FAILED',
      currentStep: ContentGenerationJobStep.EXTRACTING,
      contentAssetId: null,
      errorMessage: normalized,
      warningCount: 0,
    });
  }
}
