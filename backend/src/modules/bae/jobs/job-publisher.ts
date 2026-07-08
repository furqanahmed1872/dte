import amqplib from 'amqplib';
import { env } from '../../../config/env';
import type { ContentGenerationJobType } from '../models/enums';
import type { JobQueueMessage } from '../models/content-generation-job.types';
import { listRegisteredJobTypes } from './job-registry';

let connection: amqplib.ChannelModel | null = null;
let publishChannel: amqplib.Channel | null = null;
let queuesAsserted = false;

export type JobPublisher = {
  publish(job: JobQueueMessage): Promise<void>;
  close(): Promise<void>;
};

async function ensureChannel(): Promise<amqplib.Channel> {
  if (!env.RABBITMQ_URL) {
    throw new Error('RABBITMQ_URL is not configured');
  }
  if (!connection) {
    connection = await amqplib.connect(env.RABBITMQ_URL);
  }
  if (!publishChannel) {
    publishChannel = await connection.createChannel();
    await publishChannel.assertExchange(env.RABBITMQ_EXCHANGE, 'topic', { durable: true });
  }
  if (!queuesAsserted) {
    await assertJobQueues(publishChannel, listRegisteredJobTypes());
    queuesAsserted = true;
  }
  return publishChannel;
}

export function createJobPublisher(): JobPublisher {
  return {
    async publish(job: JobQueueMessage): Promise<void> {
      const channel = await ensureChannel();
      const routingKey = job.jobType;
      const body = Buffer.from(JSON.stringify(job));
      const published = channel.publish(env.RABBITMQ_EXCHANGE, routingKey, body, {
        persistent: true,
        contentType: 'application/json',
        messageId: job.jobId,
      });
      if (!published) {
        await new Promise<void>((resolve) => {
          channel.once('drain', resolve);
        });
      }
    },
    async close(): Promise<void> {
      if (publishChannel) {
        await publishChannel.close();
        publishChannel = null;
      }
      if (connection) {
        await connection.close();
        connection = null;
      }
    },
  };
}

export async function assertJobQueues(channel: amqplib.Channel, jobTypes: ContentGenerationJobType[]): Promise<void> {
  await channel.assertExchange(env.RABBITMQ_EXCHANGE, 'topic', { durable: true });
  await channel.assertExchange(`${env.RABBITMQ_EXCHANGE}.dlx`, 'fanout', { durable: true });
  await channel.assertQueue(`${env.RABBITMQ_EXCHANGE}.dlq`, { durable: true });
  await channel.bindQueue(`${env.RABBITMQ_EXCHANGE}.dlq`, `${env.RABBITMQ_EXCHANGE}.dlx`, '');

  for (const jobType of jobTypes) {
    await channel.assertQueue(jobType, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange': `${env.RABBITMQ_EXCHANGE}.dlx`,
      },
    });
    await channel.bindQueue(jobType, env.RABBITMQ_EXCHANGE, jobType);
  }
}

let defaultPublisher: JobPublisher | null = null;

export function getJobPublisher(): JobPublisher {
  if (!defaultPublisher) {
    defaultPublisher = createJobPublisher();
  }
  return defaultPublisher;
}

export function setJobPublisher(publisher: JobPublisher | null): void {
  defaultPublisher = publisher;
  queuesAsserted = false;
}
