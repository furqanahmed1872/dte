import { prisma } from '../../../lib/prisma';
import { ContentLifecycleState, TransitionActorType } from '../models/enums';
import type { AiActor, SystemActor } from '../models/content-lifecycle.types';
import { isLegalLifecycleTransition } from '../models/workflow-transitions';
import { contentLifecycleService } from './content-lifecycle.service';
import { baeLifecycleLog } from '../utils/pipeline-logger';
import { syncResubmitAfterRegenerate } from './resubmit-after-regenerate.service';

const SYNC_SOURCE = 'topic-lifecycle-sync';

async function tryTopicTransition(params: {
  topicId: string;
  toState: ContentLifecycleState;
  reason: string;
  actor: AiActor | SystemActor;
}): Promise<string | null> {
  const topic = await prisma.topic.findUnique({
    where: { id: params.topicId },
    select: { status: true, controlState: true },
  });
  if (!topic) return 'Topic not found during lifecycle sync';

  const from = topic.status as ContentLifecycleState;
  if (from === params.toState) {
    baeLifecycleLog.transitionSkipped({
      topicId: params.topicId,
      fromState: from,
      toState: params.toState,
      source: SYNC_SOURCE,
      skipReason: 'already_at_target',
    });
    return null;
  }
  if (!isLegalLifecycleTransition(from, params.toState)) {
    baeLifecycleLog.transitionSkipped({
      topicId: params.topicId,
      fromState: from,
      toState: params.toState,
      source: SYNC_SOURCE,
      skipReason: 'illegal_transition',
    });
    return `Cannot sync topic from ${from} to ${params.toState}`;
  }

  try {
    await contentLifecycleService.transition({
      topicId: params.topicId,
      toState: params.toState,
      actor: params.actor,
      reason: params.reason,
    });
    return null;
  } catch (err) {
    const error = err instanceof Error ? err.message : 'Transition failed';
    baeLifecycleLog.transitionFailed({
      topicId: params.topicId,
      fromState: from,
      toState: params.toState,
      actorType: params.actor.type,
      actorAgent: params.actor.agent ?? params.actor.type,
      reason: params.reason,
      source: SYNC_SOURCE,
      error,
    });
    throw err;
  }
}

/**
 * Idempotent repair after content generation finishes — keeps Topic Intake status
 * aligned with Content Queue when draft graph or assembly advanced asynchronously.
 */
export async function syncTopicLifecycleAfterGeneration(params: {
  topicId: string;
  contentAssetId?: string;
  regenerated?: boolean;
  approvalQueueReady?: boolean;
}): Promise<string[]> {
  const warnings: string[] = [];
  const aiActor: AiActor = {
    type: TransitionActorType.AI,
    agent: 'content-generation-sync',
  };
  const systemActor: SystemActor = {
    type: TransitionActorType.SYSTEM,
    agent: 'content-generation-sync',
  };

  let topic = await prisma.topic.findUnique({
    where: { id: params.topicId },
    select: { status: true },
  });
  if (!topic) {
    warnings.push('Topic not found during lifecycle sync');
    baeLifecycleLog.syncCompleted({
      topicId: params.topicId,
      initialStatus: 'UNKNOWN',
      finalStatus: 'UNKNOWN',
      approvalQueueReady: params.approvalQueueReady,
      warnings,
      source: SYNC_SOURCE,
    });
    return warnings;
  }

  const initialStatus = topic.status as ContentLifecycleState;
  baeLifecycleLog.syncStarted({
    topicId: params.topicId,
    approvalQueueReady: params.approvalQueueReady,
    initialStatus,
    source: SYNC_SOURCE,
  });

  let status = initialStatus;

  if (
    params.regenerated &&
    params.contentAssetId &&
    (status === ContentLifecycleState.REVISION_REQUIRED ||
      status === ContentLifecycleState.DRAFTING ||
      status === ContentLifecycleState.REVIEW_PENDING)
  ) {
    const resubmitWarnings = await syncResubmitAfterRegenerate({
      topicId: params.topicId,
      contentAssetId: params.contentAssetId,
    });
    warnings.push(...resubmitWarnings);
    const repaired = await prisma.topic.findUnique({
      where: { id: params.topicId },
      select: { status: true },
    });
    status = (repaired?.status ?? status) as ContentLifecycleState;
    baeLifecycleLog.syncCompleted({
      topicId: params.topicId,
      initialStatus,
      finalStatus: status,
      approvalQueueReady: params.approvalQueueReady,
      warnings,
      source: SYNC_SOURCE,
    });
    return warnings;
  }

  if (status === ContentLifecycleState.REVISION_REQUIRED) {
    const err = await tryTopicTransition({
      topicId: params.topicId,
      toState: ContentLifecycleState.DRAFTING,
      reason: 'Revised draft completed — restarting review',
      actor: aiActor,
    }).catch((e) => (e instanceof Error ? e.message : 'Drafting sync failed'));
    if (typeof err === 'string' && err) warnings.push(err);
    else status = ContentLifecycleState.DRAFTING;
  }

  if (
    status === ContentLifecycleState.INTAKE ||
    status === ContentLifecycleState.RESEARCH_NEEDED
  ) {
    const err = await tryTopicTransition({
      topicId: params.topicId,
      toState: ContentLifecycleState.DRAFTING,
      reason: 'Content generation completed — draft saved',
      actor: aiActor,
    }).catch((e) => (e instanceof Error ? e.message : 'Drafting sync failed'));
    if (typeof err === 'string' && err) warnings.push(err);
    else status = ContentLifecycleState.DRAFTING;
  }

  topic = await prisma.topic.findUnique({
    where: { id: params.topicId },
    select: { status: true },
  });
  status = (topic?.status ?? status) as ContentLifecycleState;

  if (status === ContentLifecycleState.DRAFTING) {
    const err = await tryTopicTransition({
      topicId: params.topicId,
      toState: ContentLifecycleState.REVIEW_PENDING,
      reason: 'AI draft ready for review',
      actor: aiActor,
    }).catch((e) => (e instanceof Error ? e.message : 'Review sync failed'));
    if (typeof err === 'string' && err) warnings.push(err);
    else status = ContentLifecycleState.REVIEW_PENDING;
  }

  if (params.approvalQueueReady) {
    topic = await prisma.topic.findUnique({
      where: { id: params.topicId },
      select: { status: true },
    });
    status = (topic?.status ?? status) as ContentLifecycleState;

    if (status === ContentLifecycleState.REVIEW_PENDING) {
      const err = await tryTopicTransition({
        topicId: params.topicId,
        toState: ContentLifecycleState.APPROVAL_PENDING,
        reason: 'Work packet QA passed — sent to Approval Center',
        actor: systemActor,
      }).catch((e) => (e instanceof Error ? e.message : 'Approval sync failed'));
      if (typeof err === 'string' && err) warnings.push(err);
    }
  }

  const finalTopic = await prisma.topic.findUnique({
    where: { id: params.topicId },
    select: { status: true },
  });
  const finalStatus = (finalTopic?.status ?? status) as ContentLifecycleState;

  baeLifecycleLog.syncCompleted({
    topicId: params.topicId,
    initialStatus,
    finalStatus,
    approvalQueueReady: params.approvalQueueReady,
    warnings,
    source: SYNC_SOURCE,
  });

  return warnings;
}
