import { recoverStaleJobs } from './stale-job-recovery';

let recoveryInterval: ReturnType<typeof setInterval> | null = null;

export async function runContentJobRecovery(): Promise<number> {
  return recoverStaleJobs();
}

/** Re-dispatch orphan QUEUED jobs and requeue stale RUNNING workers (API + worker). */
export function registerContentJobRecoveryJob(): void {
  if (process.env.CONTENT_JOB_RECOVERY_ENABLED === 'false') return;
  if (recoveryInterval) return;

  const intervalMs = Number(process.env.CONTENT_JOB_RECOVERY_INTERVAL_MS ?? 120_000);

  recoveryInterval = setInterval(() => {
    void runContentJobRecovery().catch((err) => {
      console.error('[ContentJobRecovery] failed', err);
    });
  }, intervalMs);
}
