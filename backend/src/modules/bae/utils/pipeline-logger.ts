import { logger } from '../../../config/logger';

type BaeLogMeta = Record<string, unknown>;

function write(level: 'info' | 'warn' | 'error', event: string, component: string, meta: BaeLogMeta): void {
  logger[level](event, {
    domain: 'bae',
    component,
    event,
    ...meta,
  });
}

/** Content generation jobs — enqueue, steps, terminal outcomes. */
export const baeJobLog = {
  enqueued(meta: {
    jobId: string;
    topicId: string | null;
    jobType: string;
    regenerate: boolean;
    requestedById?: string | null;
    contentAssetId?: string | null;
  }): void {
    write('info', 'job.enqueued', 'content-generation', meta);
  },

  started(meta: {
    jobId: string;
    topicId: string | null;
    jobType: string;
    attemptCount: number;
    currentStep: string;
    regenerate: boolean;
  }): void {
    write('info', 'job.started', 'content-generation', meta);
  },

  step(meta: {
    jobId: string;
    topicId: string;
    step: string;
    elapsedMs: number;
    stepMs: number;
    contentAssetId?: string | null;
  }): void {
    write('info', 'job.step', 'content-generation', meta);
  },

  lifecycleSync(meta: {
    jobId: string;
    topicId: string;
    approvalQueueReady: boolean;
    warnings: string[];
    topicStatusBefore?: string;
    topicStatusAfter?: string;
  }): void {
    const level = meta.warnings.length > 0 ? 'warn' : 'info';
    write(level, 'job.lifecycle_sync', 'content-generation', meta);
  },

  terminal(meta: {
    jobId: string;
    topicId: string | null;
    status: 'COMPLETED' | 'FAILED' | 'BLOCKED';
    currentStep: string;
    contentAssetId?: string | null;
    workPacketId?: string | null;
    errorMessage?: string | null;
    warningCount: number;
    totalMs?: number;
  }): void {
    const level = meta.status === 'COMPLETED' ? 'info' : 'warn';
    write(level, `job.${meta.status.toLowerCase()}`, 'content-generation', meta);
  },

  skipped(meta: { jobId: string; reason: string; status: string }): void {
    write('info', 'job.skipped', 'content-generation', meta);
  },
};

/** Topic lifecycle transitions and post-generation sync repair. */
export const baeLifecycleLog = {
  transitionApplied(meta: {
    topicId: string;
    fromState: string;
    toState: string;
    actorType: string;
    actorAgent?: string | null;
    eventId: string;
    reason?: string | null;
    source: string;
  }): void {
    write('info', 'lifecycle.transition_applied', 'lifecycle', meta);
  },

  transitionFailed(meta: {
    topicId: string;
    fromState: string;
    toState: string;
    actorType: string;
    actorAgent?: string | null;
    reason?: string | null;
    source: string;
    error: string;
  }): void {
    write('warn', 'lifecycle.transition_failed', 'lifecycle', meta);
  },

  transitionSkipped(meta: {
    topicId: string;
    fromState: string;
    toState: string;
    source: string;
    skipReason: 'already_at_target' | 'illegal_transition' | 'wrong_source_state';
  }): void {
    write('info', 'lifecycle.transition_skipped', 'lifecycle', meta);
  },

  syncStarted(meta: {
    topicId: string;
    approvalQueueReady?: boolean;
    initialStatus: string;
    source: string;
  }): void {
    write('info', 'lifecycle.sync_started', 'lifecycle', meta);
  },

  syncCompleted(meta: {
    topicId: string;
    initialStatus: string;
    finalStatus: string;
    approvalQueueReady?: boolean;
    warnings: string[];
    source: string;
  }): void {
    const level = meta.warnings.length > 0 ? 'warn' : 'info';
    write(level, 'lifecycle.sync_completed', 'lifecycle', meta);
  },
};
