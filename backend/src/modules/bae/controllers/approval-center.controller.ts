import { type Request, type Response } from 'express';
import { type AuthenticatedRequest } from '../../../shared/auth/services/auth.guard';
import { UnauthorizedError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import { PermissionLevel } from '../models/enums';
import { approvalActionSchema } from '../models/approval-center.schema';
import { approvalCenterService } from '../services/approval-center.service';
import { resolveUserActor } from '../services/actor-resolver';

async function resolveActor(req: Request) {
  const email = (req as AuthenticatedRequest).user?.email;
  if (!email) throw new UnauthorizedError('Authentication required');
  const userActor = await resolveUserActor(email);
  const user = await prisma.user.findUnique({ where: { id: userActor.userId } });
  return {
    userId: userActor.userId,
    name: user?.userName ?? email,
    permissionLevel: userActor.permissionLevel as PermissionLevel,
  };
}

export class ApprovalCenterController {
  constructor(private readonly service = approvalCenterService) {}

  listApprovals = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.listApprovals();
    res.json({ success: true, data });
  };

  performAction = async (req: Request, res: Response): Promise<void> => {
    const actor = await resolveActor(req);
    const input = approvalActionSchema.parse(req.body ?? {});
    const data = await this.service.performAction(
      req.params.id as string,
      input,
      actor.userId,
      actor.name,
      actor.permissionLevel,
    );
    res.json({ success: true, data });
  };

  submitForApproval = async (req: Request, res: Response): Promise<void> => {
    const actor = await resolveActor(req);
    const data = await this.service.submitForApproval(
      req.params.id as string,
      actor.userId,
      actor.name,
    );
    res.json({ success: true, data });
  };
}

export const approvalCenterController = new ApprovalCenterController();
