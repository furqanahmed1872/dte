import { prisma } from '../../../lib/prisma';
import { ContentLifecycleState, TransitionActorType } from '../models/enums';
import type { AiActor, SystemActor, TransitionActor, UserActor } from '../models/content-lifecycle.types';
import { isLegalLifecycleTransition } from '../models/workflow-transitions';
import { contentLifecycleService } from './content-lifecycle.service';
import { baeLifecycleLog } from '../utils/pipeline-logger';

const SYNC_SOURCE = 'topic-review-sync';

async function tryTransition(params: {
  topicId: string;
  toState: ContentLifecycleState;
  reason: string;
  actor: AiActor | SystemActor | UserActor;
}): Promise<boolean> {
  const topic = await prisma.topic.findUnique({
    where: { id: params.topicId },
    select: { status: true },
  });
  if (!topic) return false;

  const from = topic.status as ContentLifecycleState;
  if (from === params.toState) return true;
  if (!isLegalLifecycleTransition(from, params.toState)) {
    baeLifecycleLog.transitionSkipped({
      topicId: params.topicId,
      fromState: from,
      toState: params.toState,
      source: SYNC_SOURCE,
      skipReason: 'illegal_transition',
    });
    return false;
  }

  try {
    await contentLifecycleService.transition({
      topicId: params.topicId,
      toState: params.toState,
      actor: params.actor,
      reason: params.reason,
    });
    return true;
  } catch (err) {
    const error = err instanceof Error ? err.message : 'Transition failed';
    baeLifecycleLog.transitionFailed({
      topicId: params.topicId,
      fromState: from,
      toState: params.toState,
      actorType: params.actor.type,
      actorAgent: 'agent' in params.actor ? params.actor.agent : params.actor.type,
      reason: params.reason,
      source: SYNC_SOURCE,
      error,
    });
    return false;
  }
}

/** Move a sent-back topic back onto the review → approval path after a new draft is saved. */
export async function ensureTopicReviewReadyForApproval(
  topicId: string,
  reason: string,
  actor: TransitionActor = {
    type: TransitionActorType.AI,
    agent: 'topic-review-sync',
  },
): Promise<ContentLifecycleState> {
  const topic = await prisma.topic.findUnique({
    where: { id: topicId },
    select: { status: true },
  });
  if (!topic) return ContentLifecycleState.REVISION_REQUIRED;

  let status = topic.status as ContentLifecycleState;

  if (status === ContentLifecycleState.REVISION_REQUIRED) {
    const moved = await tryTransition({
      topicId,
      toState: ContentLifecycleState.DRAFTING,
      reason,
      actor,
    });
    if (moved) status = ContentLifecycleState.DRAFTING;
  }

  if (status === ContentLifecycleState.DRAFTING) {
    const moved = await tryTransition({
      topicId,
      toState: ContentLifecycleState.REVIEW_PENDING,
      reason,
      actor,
    });
    if (moved) status = ContentLifecycleState.REVIEW_PENDING;
  }

  const refreshed = await prisma.topic.findUnique({
    where: { id: topicId },
    select: { status: true },
  });
  return (refreshed?.status ?? status) as ContentLifecycleState;
}
