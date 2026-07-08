import { platformPackPublishService } from '../services/platform-pack-publish.service';

let publishInterval: ReturnType<typeof setInterval> | null = null;

export async function runPublishSchedulerJob(): Promise<{
  attempted: number;
  published: number;
  failed: number;
}> {
  return platformPackPublishService.processDueScheduledPublishes();
}

/** Poll scheduled platform packs and publish when due */
export function registerPublishSchedulerJob(): void {
  if (process.env.PUBLISH_SCHEDULER_JOB_ENABLED === 'false') return;
  if (publishInterval) return;

  const intervalMs = Number(process.env.PUBLISH_SCHEDULER_INTERVAL_MS ?? 60_000);

  publishInterval = setInterval(() => {
    void runPublishSchedulerJob().catch((err) => {
      console.error('[PublishSchedulerJob] failed', err);
    });
  }, intervalMs);
}
