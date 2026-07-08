import type { Request, Response } from 'express';
import { type AuthenticatedRequest } from '../../../shared/auth/services/auth.guard';
import { UnauthorizedError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import { PermissionLevel } from '../models/enums';
import { approvalReleaseService } from '../services/approval-release.service';
import { resolveUserActor } from '../services/actor-resolver';

async function resolveActor(req: Request) {
  const email = (req as AuthenticatedRequest).user?.email;
  if (!email) throw new UnauthorizedError('Authentication required');
  const userActor = await resolveUserActor(email);
  const user = await prisma.user.findUnique({ where: { id: userActor.userId } });
  return {
    userId: userActor.userId,
    displayName: user?.userName ?? email,
    permissionLevel: userActor.permissionLevel as PermissionLevel,
  };
}

export class ApprovalReleaseController {
  publish = async (req: Request, res: Response): Promise<void> => {
    const actor = await resolveActor(req);
    const data = await approvalReleaseService.approveAndPublish(req.params.id as string, actor);
    res.json({ success: true, data });
  };

  scheduleIntent = async (req: Request, res: Response): Promise<void> => {
    const actor = await resolveActor(req);
    const data = await approvalReleaseService.approveForSchedule(req.params.id as string, actor);
    res.json({ success: true, data });
  };
}

export const approvalReleaseController = new ApprovalReleaseController();
