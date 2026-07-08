import { type Request, type Response } from 'express';
import { type AuthenticatedRequest } from '../../../shared/auth/services/auth.guard';
import { UnauthorizedError } from '../../../errors/app-error';
import { contentLifecycleService } from '../services/content-lifecycle.service';
import { resolveUserActor } from '../services/actor-resolver';
import {
  type ClearControlStateInput,
  type EnterControlStateInput,
  type ListControlStateQuery,
  type TransitionTopicInput,
} from '../models/content-lifecycle.schema';
import { type ContentLifecycleControlState, type ContentLifecycleState } from '../models/enums';

function requireAuthenticatedEmail(req: Request): string {
  const email = (req as AuthenticatedRequest).user?.email;
  if (!email) {
    throw new UnauthorizedError('Authentication required');
  }
  return email;
}

function requireTopicId(req: Request): string {
  return req.params.topicId as string;
}

export class ContentLifecycleController {
  constructor(private readonly service = contentLifecycleService) {}

  transitionTopic = async (req: Request, res: Response): Promise<void> => {
    const actor = await resolveUserActor(requireAuthenticatedEmail(req));
    const { toState, reason } = req.body as TransitionTopicInput;

    const result = await this.service.transition({
      topicId: requireTopicId(req),
      toState: toState as ContentLifecycleState,
      reason,
      actor,
    });

    res.status(200).json({ success: true, data: result });
  };

  enterControlState = async (req: Request, res: Response): Promise<void> => {
    const actor = await resolveUserActor(requireAuthenticatedEmail(req));
    const { controlState, reason } = req.body as EnterControlStateInput;

    const result = await this.service.enterControlState({
      topicId: requireTopicId(req),
      controlState: controlState as ContentLifecycleControlState,
      reason,
      actor,
    });

    res.status(200).json({ success: true, data: result });
  };

  clearControlState = async (req: Request, res: Response): Promise<void> => {
    const actor = await resolveUserActor(requireAuthenticatedEmail(req));
    const { reason } = req.body as ClearControlStateInput;

    const result = await this.service.clearControlState({
      topicId: requireTopicId(req),
      reason,
      actor,
    });

    res.status(200).json({ success: true, data: result });
  };

  /** Step 6 — Blocked/Escalated/Hold must be queryable, never silently stuck. */
  listControlState = async (req: Request, res: Response): Promise<void> => {
    const { state } = req.query as ListControlStateQuery;

    const topics = await this.service.listInControlState(
      state as ContentLifecycleControlState | undefined,
    );

    res.status(200).json({ success: true, data: topics });
  };
}

export const contentLifecycleController = new ContentLifecycleController();
