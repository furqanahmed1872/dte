import { ContentGenerationJobStatus, ContentGenerationJobType } from '../models/enums';
import type { ContentGenerationJobRecord } from '../models/content-generation-job.types';

const IMAGE_STEPS = new Set(['DRAFT_SAVED', 'GENERATING_IMAGE']);
const FINISHING_STEPS = new Set(['ASSEMBLING', 'COMPLETED']);
const DRAFT_TEXT_STEPS = new Set([
  'QUEUED',
  'SOURCES_SELECTING',
  'SOURCES_SELECTED',
  'EXTRACTING',
  'EVIDENCE_READY',
  'DRAFTING',
]);

function isDiscoveryJob(job: ContentGenerationJobRecord): boolean {
  return job.jobType === ContentGenerationJobType.TOPIC_DISCOVER;
}

function isWebinarJob(job: ContentGenerationJobRecord): boolean {
  return job.payload.contentType === 'WEBINAR';
}

/** User-facing progress label — generic; no queue position or internal step names. */
export function buildJobStepLabel(job: ContentGenerationJobRecord, _queueAhead = 0): string {
  if (isDiscoveryJob(job)) {
    if (job.status === ContentGenerationJobStatus.COMPLETED) {
      return 'Complete';
    }
    if (job.status === ContentGenerationJobStatus.QUEUED) {
      return 'Scanning registry sources…';
    }
    if (job.status === ContentGenerationJobStatus.RUNNING) {
      const step = job.currentStep;
      if (step === 'SOURCES_SELECTING' || step === 'SOURCES_SELECTED' || step === 'EXTRACTING') {
        return 'Scanning registry sources…';
      }
      if (step === 'DRAFTING') return 'Generating suggestions…';
      if (step === 'COMPLETED') return 'Complete';
      return 'Generating suggestions…';
    }
    return 'Scanning registry sources…';
  }

  const webinar = isWebinarJob(job);

  if (job.status === ContentGenerationJobStatus.QUEUED) {
    return webinar ? 'Starting webinar…' : 'Generating draft…';
  }

  if (job.status === ContentGenerationJobStatus.RUNNING) {
    const step = job.currentStep;

    if (webinar) {
      if (step === 'SOURCES_SELECTING' || step === 'SOURCES_SELECTED') {
        return 'Selecting sources…';
      }
      if (step === 'EXTRACTING' || step === 'EVIDENCE_READY') {
        return 'Extracting evidence…';
      }
      if (step === 'DRAFTING') return 'Generating script, slides & detail page…';
      if (IMAGE_STEPS.has(step)) return 'Generating images…';
      if (step === 'ASSEMBLING') return 'Assembling work packet…';
      if (FINISHING_STEPS.has(step)) return 'Finishing webinar…';
      return 'Generating webinar…';
    }

    if (IMAGE_STEPS.has(step)) {
      return 'Generating images…';
    }
    if (FINISHING_STEPS.has(step)) {
      return 'Finishing draft…';
    }
    if (DRAFT_TEXT_STEPS.has(step)) {
      return 'Generating draft…';
    }
    return 'Generating draft…';
  }

  return webinar ? 'Generating webinar…' : 'Generating draft…';
}
