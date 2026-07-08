import { type Request, type Response } from 'express';
import { type AuthenticatedRequest } from '../../../shared/auth/services/auth.guard';
import { UnauthorizedError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import { type PermissionLevel } from '../models/enums';
import {
  schedulePlatformPackSchema,
  updatePlatformPackSchema,
} from '../models/platform-pack.schema';
import { platformPackService } from '../services/platform-pack.service';
import { resolveUserActor } from '../services/actor-resolver';

async function resolveActor(req: Request) {
  const email = (req as AuthenticatedRequest).user?.email;
  if (!email) throw new UnauthorizedError('Authentication required');
  const userActor = await resolveUserActor(email);
  const user = await prisma.user.findUnique({ where: { id: userActor.userId } });
  return {
    userId: userActor.userId,
    permissionLevel: userActor.permissionLevel as PermissionLevel,
    name: user?.userName ?? email,
  };
}

export class PlatformPackController {
  listDashboard = async (_req: Request, res: Response): Promise<void> => {
    const data = await platformPackService.listDashboardPacks();
    res.json({ success: true, data });
  };

  listByContent = async (req: Request, res: Response): Promise<void> => {
    const data = await platformPackService.listByContentId(req.params.id as string);
    res.json({ success: true, data });
  };

  listCalendar = async (_req: Request, res: Response): Promise<void> => {
    const data = await platformPackService.listCalendar();
    res.json({ success: true, data });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const input = updatePlatformPackSchema.parse(req.body ?? {});
    const data = await platformPackService.updatePack(req.params.id as string, input);
    res.json({ success: true, data });
  };

  schedule = async (req: Request, res: Response): Promise<void> => {
    const actor = await resolveActor(req);
    const input = schedulePlatformPackSchema.parse(req.body ?? {});
    const data = await platformPackService.schedulePack(req.params.id as string, input, actor);
    res.json({ success: true, data });
  };

  publish = async (req: Request, res: Response): Promise<void> => {
    const actor = await resolveActor(req);
    const data = await platformPackService.publishPackNow(req.params.id as string, actor);
    res.json({ success: true, data });
  };

  sendToPap = async (req: Request, res: Response): Promise<void> => {
    const actor = await resolveActor(req);
    const data = await platformPackService.sendToPap(req.params.id as string, actor);
    res.json({ success: true, data });
  };
}

export const platformPackController = new PlatformPackController();
