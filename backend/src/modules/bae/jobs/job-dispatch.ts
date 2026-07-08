import { logger } from '../../../config/logger';
import { env, isDevelopment } from '../../../config/env';
import type { JobQueueMessage } from '../models/content-generation-job.types';
import { contentGenerationJobRepository } from '../repositories/content-generation-job.repository';
import { getJobProcessor } from './job-registry';
import { getJobPublisher, type JobPublisher } from './job-publisher';

function isRabbitMqConnectionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name;
  if (name === 'AggregateError' || name === 'ECONNREFUSED' || name === 'ENOTFOUND') {
    return true;
  }
  const message = (err as { message?: string }).message ?? '';
  return /ECONNREFUSED|ENOTFOUND|connect ECONNREFUSED|socket/i.test(message);
}

async function runContentJobInline(jobId: string): Promise<void> {
  try {
    const job = await contentGenerationJobRepository.findById(jobId);
    if (!job) {
      logger.error('Inline job dispatch failed — job not found', { jobId });
      return;
    }

    const processor = getJobProcessor(job.jobType);
    if (!processor) {
      logger.error('Inline job dispatch failed — no processor registered', {
        jobId,
        jobType: job.jobType,
      });
      return;
    }

    logger.info('Running content job inline', { jobId, jobType: job.jobType });
    await processor(job);
    logger.info('Inline content job finished', { jobId, jobType: job.jobType });
  } catch (err) {
    logger.error('Inline content job failed', {
      jobId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/** Publish to RabbitMQ, or run inline in local development when the broker is down. */
export async function dispatchContentGenerationJob(
  message: JobQueueMessage,
  publisher: JobPublisher = getJobPublisher(),
): Promise<void> {
  if (!env.RABBITMQ_URL) {
    if (isDevelopment) {
      logger.warn('RABBITMQ_URL not set — running content job inline (development only)', {
        jobId: message.jobId,
      });
      void runContentJobInline(message.jobId);
      return;
    }
    throw new Error('RABBITMQ_URL is not configured');
  }

  try {
    await publisher.publish(message);
  } catch (err) {
    if (isDevelopment && isRabbitMqConnectionError(err)) {
      logger.warn('RabbitMQ unavailable — running content job inline (development only)', {
        jobId: message.jobId,
        jobType: message.jobType,
      });
      void runContentJobInline(message.jobId);
      return;
    }

    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Could not publish draft job to RabbitMQ (${detail}). ` +
        'Start RabbitMQ on port 5672 and run `bun run worker:dev`, or use NODE_ENV=development for inline processing.',
      { cause: err },
    );
  }
}
