import { logger } from '../../../config/logger';
import { env } from '../../../config/env';
import { ContentGenerationJobStatus } from '../models/enums';
import {
  contentGenerationJobRepository,
  type ContentGenerationJobRepository,
} from '../repositories/content-generation-job.repository';
import { dispatchContentGenerationJob } from './job-dispatch';

const ORPHAN_QUEUED_MINUTES = 2;

/** Requeue RUNNING jobs whose worker heartbeat went stale. */
export async function recoverStaleRunningJobs(
  repo: ContentGenerationJobRepository = contentGenerationJobRepository,
): Promise<number> {
  const cutoff = new Date(Date.now() - env.JOB_STALE_MINUTES * 60 * 1000);
  const stale = await repo.findStaleRunning(cutoff);
  let recovered = 0;

  for (const job of stale) {
    if (job.attemptCount >= env.JOB_MAX_ATTEMPTS) {
      await repo.markTerminal(job.id, ContentGenerationJobStatus.FAILED, {
        errorMessage: 'Job exceeded max attempts after worker timeout',
        currentStep: job.currentStep,
      });
      recovered += 1;
      continue;
    }

    const requeued = await repo.requeueStale(job.id);
    await dispatchContentGenerationJob({
      v: 1,
      jobId: requeued.id,
      jobType: requeued.jobType,
      topicId: requeued.topicId,
      createdAt: new Date().toISOString(),
    });
    recovered += 1;
  }

  return recovered;
}

/** Re-dispatch QUEUED jobs that were never started (e.g. RabbitMQ down during publish). */
export async function recoverOrphanQueuedJobs(
  repo: ContentGenerationJobRepository = contentGenerationJobRepository,
  options?: { minAgeMs?: number },
): Promise<number> {
  const minAgeMs = options?.minAgeMs ?? ORPHAN_QUEUED_MINUTES * 60 * 1000;
  const olderThan = minAgeMs > 0 ? new Date(Date.now() - minAgeMs) : undefined;
  const orphans = await repo.findOrphanQueued(olderThan);
  let recovered = 0;

  for (const job of orphans) {
    logger.warn('Recovering orphan queued content job', {
      jobId: job.id,
      jobType: job.jobType,
      topicId: job.topicId,
      createdAt: job.createdAt,
    });

    await dispatchContentGenerationJob({
      v: 1,
      jobId: job.id,
      jobType: job.jobType,
      topicId: job.topicId,
      createdAt: job.createdAt,
    });
    recovered += 1;
  }

  return recovered;
}

export async function recoverStaleJobs(
  repo: ContentGenerationJobRepository = contentGenerationJobRepository,
): Promise<number> {
  const running = await recoverStaleRunningJobs(repo);
  const queued = await recoverOrphanQueuedJobs(repo);
  return running + queued;
}
