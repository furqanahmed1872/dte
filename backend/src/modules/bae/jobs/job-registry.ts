import type { ContentGenerationJobRecord } from '../models/content-generation-job.types';
import { ContentGenerationJobType } from '../models/enums';
import { processBlogGenerateJob } from './blog-generate.processor';
import { processTopicDiscoverJob } from './topic-discover.processor';

export type JobProcessor = (job: ContentGenerationJobRecord) => Promise<void>;

const processors = new Map<ContentGenerationJobType, JobProcessor>();

processors.set(ContentGenerationJobType.BLOG_GENERATE, processBlogGenerateJob);
processors.set(ContentGenerationJobType.WEBINAR_GENERATE, processBlogGenerateJob);
processors.set(ContentGenerationJobType.TOPIC_DISCOVER, processTopicDiscoverJob);

export function getJobProcessor(jobType: ContentGenerationJobType): JobProcessor | undefined {
  return processors.get(jobType);
}

export function listRegisteredJobTypes(): ContentGenerationJobType[] {
  return [...processors.keys()];
}

export function registerJobProcessor(jobType: ContentGenerationJobType, processor: JobProcessor): void {
  processors.set(jobType, processor);
}
