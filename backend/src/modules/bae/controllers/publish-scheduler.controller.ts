import type { Request, Response } from 'express';
import { ForbiddenError } from '../../../errors/app-error';
import { type AuthenticatedRequest } from '../../../shared/auth/services/auth.guard';
import { PermissionLevel } from '../models/enums';
import { runPublishSchedulerJob } from '../jobs/publish-scheduler.job';
import { resolveUserActor } from '../services/actor-resolver';

export class PublishSchedulerController {
  run = async (req: Request, res: Response): Promise<void> => {
    const email = (req as AuthenticatedRequest).user?.email;
    if (!email) throw new ForbiddenError('Authentication required');
    const actor = await resolveUserActor(email);
    if (actor.permissionLevel !== PermissionLevel.ADMIN) {
      throw new ForbiddenError('ADMIN permission required');
    }
    const data = await runPublishSchedulerJob();
    res.json({ success: true, data });
  };
}

export const publishSchedulerController = new PublishSchedulerController();
