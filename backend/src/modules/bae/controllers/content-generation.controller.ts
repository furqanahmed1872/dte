import { type Request, type Response } from 'express';
import { type AuthenticatedRequest } from '../../../shared/auth/services/auth.guard';
import { UnauthorizedError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import {
  contentQueueQuerySchema,
  generateDraftSchema,
  regenerateSectionSchema,
  rollbackVersionSchema,
} from '../models/content-generation.schema';
import { contentGenerationService } from '../services/content-generation.service';

async function resolveUserId(req: Request): Promise<string> {
  const email = (req as AuthenticatedRequest).user?.email;
  if (!email) throw new UnauthorizedError('Authentication required');
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new UnauthorizedError('User not found');
  return user.id;
}

export class ContentGenerationController {
  constructor(private readonly service = contentGenerationService) {}

  getTopics = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.listTopics();
    res.json({ success: true, data });
  };

  getContentQueue = async (req: Request, res: Response): Promise<void> => {
    const query = contentQueueQuerySchema.parse(req.query);
    const data = await this.service.listQueue(query);
    res.json({ success: true, data });
  };

  getContentDetail = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getContentDetail(req.params.id as string);
    res.json({ success: true, data });
  };

  getHeroImageData = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getHeroImageData(req.params.id as string);
    res.json({ success: true, data });
  };

  getGenerationStatus = async (req: Request, res: Response): Promise<void> => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    const data = await this.service.getGenerationStatus(req.params.topicId as string);
    res.json({ success: true, data });
  };

  getJobStatus = async (req: Request, res: Response): Promise<void> => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    const data = await this.service.getJobStatus(req.params.jobId as string);
    res.json({ success: true, data });
  };

  generateDraft = async (req: Request, res: Response): Promise<void> => {
    const userId = await resolveUserId(req);
    const input = generateDraftSchema.parse(req.body ?? {});
    const data = await this.service.generateDraft(req.params.topicId as string, input, userId);
    res.status(202).json({ success: true, data });
  };

  retryGeneration = async (req: Request, res: Response): Promise<void> => {
    const userId = await resolveUserId(req);
    const input = generateDraftSchema.parse(req.body ?? {});
    const data = await this.service.retryGeneration(req.params.topicId as string, input, userId);
    res.status(202).json({ success: true, data });
  };

  rollbackVersion = async (req: Request, res: Response): Promise<void> => {
    const userId = await resolveUserId(req);
    const input = rollbackVersionSchema.parse(req.body ?? {});
    const data = await this.service.rollbackVersion(req.params.id as string, input, userId);
    res.json({ success: true, data });
  };

  regenerateSection = async (req: Request, res: Response): Promise<void> => {
    const userId = await resolveUserId(req);
    const input = regenerateSectionSchema.parse(req.body ?? {});
    const data = await this.service.regenerateSection(req.params.id as string, input, userId);
    res.json({ success: true, data });
  };
}

export const contentGenerationController = new ContentGenerationController();
