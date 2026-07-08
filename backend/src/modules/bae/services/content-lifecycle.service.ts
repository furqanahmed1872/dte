import { type Topic } from '@prisma/client';
import { prisma } from '../../../lib/prisma';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../errors/app-error';
import { type ContentLifecycleControlState, ContentLifecycleState, TransitionActorType } from '../models/enums';
import {
  AI_FORBIDDEN_STATES,
  APPROVER_OF_RECORD_REQUIRED_STATES,
  EXPLICIT_APPROVAL_REQUIRED_STATES,
  REASON_REQUIRED_STATES,
  TRANSITION_PERMISSION_REQUIREMENTS,
  hasMinimumPermission,
  isLegalLifecycleTransition,
} from '../models/workflow-transitions';
import {
  type ClearControlStateRequest,
  type EnterControlStateRequest,
  type TransitionRequest,
} from '../models/content-lifecycle.types';
import { baeLifecycleLog } from '../utils/pipeline-logger';

/**
 * The ONLY function in the codebase allowed to write `Topic.status` or
 * `Topic.controlState`. Every move is checked against the explicit allow-list in
 * models/workflow-transitions.ts, gated for approval where required, and logged to
 * ContentLifecycleEvent. See docs/content-lifecycle-state-machine.md for the rules
 * this enforces.
 */
export class ContentLifecycleService {
  async transition(request: TransitionRequest): Promise<{ topic: Topic; eventId: string }> {
    const { topicId, toState, actor, reason } = request;

    return prisma.$transaction(async (tx) => {
      const topic = await tx.topic.findUnique({ where: { id: topicId } });
      if (!topic) {
        throw new NotFoundError(`Topic ${topicId} not found`);
      }

      if (topic.controlState) {
        throw new ConflictError(
          `Topic ${topicId} is ${topic.controlState} — it must be cleared before any lifecycle transition`,
        );
      }

      const fromState = topic.status as ContentLifecycleState;

      if (!isLegalLifecycleTransition(fromState, toState)) {
        throw new ValidationError(`Illegal transition: ${fromState} -> ${toState} is not in the allow-list`);
      }

      if (REASON_REQUIRED_STATES.has(toState) && !reason) {
        throw new ValidationError(`A reason is required to move into ${toState}`);
      }

      if (AI_FORBIDDEN_STATES.has(toState) && actor.type === TransitionActorType.AI) {
        throw new ForbiddenError(`AI actors cannot trigger a transition into ${toState}`);
      }

      if (EXPLICIT_APPROVAL_REQUIRED_STATES.has(toState)) {
        if (actor.type !== TransitionActorType.USER) {
          throw new ForbiddenError(
            `Entering ${toState} requires an explicit human approval action — ${actor.type} actors cannot trigger it`,
          );
        }
        const required = TRANSITION_PERMISSION_REQUIREMENTS[toState];
        if (required && !hasMinimumPermission(actor.permissionLevel, required)) {
          throw new ForbiddenError(`Actor lacks ${required} permission required to approve ${toState}`);
        }
      } else if (APPROVER_OF_RECORD_REQUIRED_STATES.has(toState)) {
        if (actor.type === TransitionActorType.AI) {
          throw new ForbiddenError(`AI actors cannot trigger a transition into ${toState}`);
        }
        const approverOfRecord = await tx.contentLifecycleEvent.findFirst({
          where: {
            topicId,
            toState: ContentLifecycleState.APPROVED,
            triggeredByUserId: { not: null },
          },
        });
        if (!approverOfRecord) {
          throw new ForbiddenError(
            `Cannot move into ${toState} — no recorded approver of record exists for this topic`,
          );
        }
      } else {
        const required = TRANSITION_PERMISSION_REQUIREMENTS[toState];
        if (required && actor.type === TransitionActorType.USER && !hasMinimumPermission(actor.permissionLevel, required)) {
          throw new ForbiddenError(`Actor lacks ${required} permission required to move into ${toState}`);
        }
      }

      const updated = await tx.topic.update({
        where: { id: topicId },
        data: { status: toState },
      });

      const event = await tx.contentLifecycleEvent.create({
        data: {
          topicId,
          fromState,
          toState,
          triggeredByType: actor.type,
          triggeredByUserId: actor.type === TransitionActorType.USER ? actor.userId : null,
          triggeredByAgent: actor.type !== TransitionActorType.USER ? actor.agent ?? actor.type : null,
          reason,
        },
      });

      baeLifecycleLog.transitionApplied({
        topicId,
        fromState,
        toState,
        actorType: actor.type,
        actorAgent: actor.type !== TransitionActorType.USER ? actor.agent ?? actor.type : null,
        eventId: event.id,
        reason,
        source: 'content-lifecycle.service',
      });

      return { topic: updated, eventId: event.id };
    });
  }

  /** Attach a control state (Blocked/Escalated/Hold) on top of the current lifecycle state. */
  async enterControlState(
    request: EnterControlStateRequest,
  ): Promise<{ topic: Topic; eventId: string }> {
    const { topicId, controlState, reason, actor } = request;

    if (!reason) {
      throw new ValidationError(`A reason is required to enter ${controlState}`);
    }

    return prisma.$transaction(async (tx) => {
      const topic = await tx.topic.findUnique({ where: { id: topicId } });
      if (!topic) {
        throw new NotFoundError(`Topic ${topicId} not found`);
      }
      if (topic.controlState) {
        throw new ConflictError(`Topic ${topicId} is already ${topic.controlState}`);
      }

      const fromState = topic.status as ContentLifecycleState;

      const updated = await tx.topic.update({
        where: { id: topicId },
        data: {
          controlState,
          controlStateReason: reason,
          priorState: fromState,
        },
      });

      const event = await tx.contentLifecycleEvent.create({
        data: {
          topicId,
          fromState,
          toState: controlState,
          triggeredByType: actor.type,
          triggeredByUserId: actor.type === TransitionActorType.USER ? actor.userId : null,
          triggeredByAgent: actor.type !== TransitionActorType.USER ? actor.agent ?? actor.type : null,
          reason,
        },
      });

      return { topic: updated, eventId: event.id };
    });
  }

  /**
   * Clear a control state and resume the underlying lifecycle state. Only a human
   * (USER) actor may clear Blocked/Escalated/Hold — AI and system actors can flag but
   * never clear, so a stuck item can never silently un-stick itself.
   */
  async clearControlState(
    request: ClearControlStateRequest,
  ): Promise<{ topic: Topic; eventId: string }> {
    const { topicId, actor, reason } = request;

    return prisma.$transaction(async (tx) => {
      const topic = await tx.topic.findUnique({ where: { id: topicId } });
      if (!topic) {
        throw new NotFoundError(`Topic ${topicId} not found`);
      }
      if (!topic.controlState) {
        throw new ConflictError(`Topic ${topicId} has no control state to clear`);
      }

      const fromState = topic.controlState as ContentLifecycleControlState;
      const resumeState = topic.priorState as ContentLifecycleState;

      const updated = await tx.topic.update({
        where: { id: topicId },
        data: {
          controlState: null,
          controlStateReason: null,
          priorState: null,
        },
      });

      const event = await tx.contentLifecycleEvent.create({
        data: {
          topicId,
          fromState,
          toState: resumeState,
          triggeredByType: actor.type,
          triggeredByUserId: actor.userId,
          reason,
        },
      });

      return { topic: updated, eventId: event.id };
    });
  }

  /** Everything currently sitting in Blocked, Escalated, or Hold (Rule 3 — visible blocking). */
  async listInControlState(controlState?: ContentLifecycleControlState): Promise<Topic[]> {
    return prisma.topic.findMany({
      where: controlState ? { controlState } : { controlState: { not: null } },
      orderBy: { updatedAt: 'desc' },
    });
  }
}

export const contentLifecycleService = new ContentLifecycleService();
