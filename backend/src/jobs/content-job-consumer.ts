import amqplib, { type Channel, type ChannelModel, type ConsumeMessage } from 'amqplib';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { getJobProcessor, listRegisteredJobTypes } from '../modules/bae/jobs/job-registry';
import { assertJobQueues } from '../modules/bae/jobs/job-publisher';
import { recoverStaleJobs } from '../modules/bae/jobs/stale-job-recovery';
import type { JobQueueMessage } from '../modules/bae/models/content-generation-job.types';
import { ContentGenerationJobStatus } from '../modules/bae/models/enums';
import { contentGenerationJobRepository } from '../modules/bae/repositories/content-generation-job.repository';

let connection: ChannelModel | null = null;
let channel: Channel | null = null;
const consumerTags: string[] = [];

function isTerminalStatus(status: string): boolean {
  return (
    status === ContentGenerationJobStatus.COMPLETED ||
    status === ContentGenerationJobStatus.FAILED ||
    status === ContentGenerationJobStatus.BLOCKED ||
    status === ContentGenerationJobStatus.CANCELLED
  );
}

function parseMessage(content: Buffer): JobQueueMessage | null {
  try {
    const parsed = JSON.parse(content.toString()) as JobQueueMessage;
    if (parsed.v !== 1 || !parsed.jobId || !parsed.jobType) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function handleMessage(msg: ConsumeMessage): Promise<void> {
  const ch = channel;
  if (!ch) return;

  const payload = parseMessage(msg.content);
  if (!payload) {
    ch.nack(msg, false, false);
    return;
  }

  const job = await contentGenerationJobRepository.findById(payload.jobId);
  if (!job) {
    logger.warn('Job message references missing job', { jobId: payload.jobId });
    ch.ack(msg);
    return;
  }

  if (job.status === ContentGenerationJobStatus.CANCELLED) {
    ch.ack(msg);
    return;
  }

  const processor = getJobProcessor(job.jobType);
  if (!processor) {
    logger.error('No processor registered for job type', { jobType: job.jobType });
    ch.nack(msg, false, false);
    return;
  }

  try {
    logger.info('Received content job', { jobId: job.id, jobType: job.jobType, status: job.status });
    await processor(job);
    ch.ack(msg);
    logger.info('Finished content job', { jobId: job.id });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    logger.error('Job processing failed', { jobId: job.id, error: errorMessage });

    const fresh = await contentGenerationJobRepository.findById(job.id);
    if (!fresh) {
      ch.ack(msg);
      return;
    }

    if (isTerminalStatus(fresh.status)) {
      ch.ack(msg);
      return;
    }

    if (fresh.attemptCount >= env.JOB_MAX_ATTEMPTS) {
      if (fresh.status !== ContentGenerationJobStatus.FAILED) {
        await contentGenerationJobRepository.markTerminal(fresh.id, ContentGenerationJobStatus.FAILED, {
          errorMessage: errorMessage || 'Job exceeded max attempts',
          currentStep: fresh.currentStep,
        });
      }
      ch.nack(msg, false, false);
      return;
    }

    ch.nack(msg, false, true);
  }
}

export async function startContentJobConsumer(): Promise<void> {
  if (!env.RABBITMQ_URL) {
    throw new Error('RABBITMQ_URL is required to start the BAE content job consumer');
  }

  connection = await amqplib.connect(env.RABBITMQ_URL);
  channel = await connection.createChannel();
  channel.prefetch(env.RABBITMQ_PREFETCH);

  const jobTypes = listRegisteredJobTypes();
  await assertJobQueues(channel, jobTypes);

  const recovered = await recoverStaleJobs();
  if (recovered > 0) {
    logger.info('Recovered stale content generation jobs', { count: recovered });
  }

  logger.info('Waiting for content jobs', { queues: jobTypes });

  for (const jobType of jobTypes) {
    const { consumerTag } = await channel.consume(
      jobType,
      (msg) => {
        if (!msg) return;
        void handleMessage(msg).catch((handlerErr) => {
          logger.error('Unhandled message handler error', {
            jobType,
            error: handlerErr instanceof Error ? handlerErr.message : String(handlerErr),
          });
          channel?.nack(msg, false, false);
        });
      },
      { noAck: false },
    );
    consumerTags.push(consumerTag);
  }
}

export async function stopContentJobConsumer(): Promise<void> {
  if (channel) {
    for (const tag of consumerTags) {
      await channel.cancel(tag);
    }
    consumerTags.length = 0;
    await channel.close();
    channel = null;
  }
  if (connection) {
    await connection.close();
    connection = null;
  }
  logger.info('Content job consumer stopped');
}
