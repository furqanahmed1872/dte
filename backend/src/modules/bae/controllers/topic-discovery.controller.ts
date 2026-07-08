import { type Request, type Response } from 'express';
import { type AuthenticatedRequest } from '../../../shared/auth/services/auth.guard';
import { UnauthorizedError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import { contentGenerationJobService } from '../jobs/content-generation-job.service';

async function resolveUserId(req: Request): Promise<string> {
  const email = (req as AuthenticatedRequest).user?.email;
  if (!email) throw new UnauthorizedError('Authentication required');
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new UnauthorizedError('User not found');
  return user.id;
}

export class TopicDiscoveryController {
  startDiscovery = async (req: Request, res: Response): Promise<void> => {
    const userId = await resolveUserId(req);
    const data = await contentGenerationJobService.enqueueTopicDiscovery(userId);
    res.status(202).json({ success: true, data });
  };
}

export const topicDiscoveryController = new TopicDiscoveryController();
