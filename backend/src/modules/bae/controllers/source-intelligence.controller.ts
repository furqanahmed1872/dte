import { type Request, type Response } from 'express';
import { type AuthenticatedRequest } from '../../../shared/auth/services/auth.guard';
import { UnauthorizedError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import {
  createCitationSchema,
  createEvidencePacketSchema,
  sourceApprovalSchema,
  sourceIntakeSchema,
  sourceListQuerySchema,
  sourceUpdateSchema,
  fetchSourcesSchema,
  topicFromSourceSchema,
  topicIntakeSchema,
} from '../models/source-intelligence.schema';
import { sourceIntelligenceService } from '../services/source-intelligence.service';

async function resolveUserId(req: Request): Promise<string> {
  const email = (req as AuthenticatedRequest).user?.email;
  if (!email) throw new UnauthorizedError('Authentication required');
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new UnauthorizedError('User not found');
  return user.id;
}

export class SourceIntelligenceController {
  constructor(private readonly service = sourceIntelligenceService) {}

  getSourcePanels = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getSourcePanels();
    res.json({ success: true, data });
  };

  getSourceIntelligence = async (req: Request, res: Response): Promise<void> => {
    const query = sourceListQuerySchema.parse(req.query);
    const data = await this.service.listSourceIntelligence(query);
    res.json({ success: true, data });
  };

  listSources = async (req: Request, res: Response): Promise<void> => {
    const query = sourceListQuerySchema.parse(req.query);
    const data = await this.service.listSourceIntelligence(query);
    res.json({ success: true, data });
  };

  getSourceDetail = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getSourceDetail(req.params.id as string);
    res.json({ success: true, data });
  };

  intakeSource = async (req: Request, res: Response): Promise<void> => {
    const input = sourceIntakeSchema.parse(req.body);
    const data = await this.service.intakeSource(input);
    res.status(201).json({ success: true, data });
  };

  updateSource = async (req: Request, res: Response): Promise<void> => {
    const input = sourceUpdateSchema.parse(req.body);
    const data = await this.service.updateSource(req.params.id as string, input);
    res.json({ success: true, data });
  };

  retireSource = async (req: Request, res: Response): Promise<void> => {
    const userId = await resolveUserId(req);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
    const data = await this.service.retireSource(req.params.id as string, userId, reason);
    res.json({ success: true, data });
  };

  updateApproval = async (req: Request, res: Response): Promise<void> => {
    const userId = await resolveUserId(req);
    const input = sourceApprovalSchema.parse(req.body);
    const data = await this.service.updateApproval(req.params.id as string, userId, input);
    res.json({ success: true, data });
  };

  createTopicIntake = async (req: Request, res: Response): Promise<void> => {
    const userId = await resolveUserId(req);
    const input = topicIntakeSchema.parse(req.body);
    const data = await this.service.createTopicIntake(input, userId);
    res.status(201).json({ success: true, data });
  };

  createTopicFromSource = async (req: Request, res: Response): Promise<void> => {
    const userId = await resolveUserId(req);
    const input = topicFromSourceSchema.parse(req.body);
    const data = await this.service.createTopicFromSource(input, userId);
    res.status(201).json({ success: true, data });
  };

  fetchSourcesForTopic = async (req: Request, res: Response): Promise<void> => {
    const reviewerId = await resolveUserId(req);
    const input = fetchSourcesSchema.parse(req.body ?? {});
    const data = await this.service.fetchSourcesForTopic(req.params.id as string, reviewerId, input);
    res.json({ success: true, data });
  };

  deleteTopic = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.deleteTopic(req.params.id as string);
    res.json({ success: true, data });
  };

  getTopicFetchLogs = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getTopicFetchLogs(req.params.id as string);
    res.json({ success: true, data });
  };

  listEvidencePackets = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.listEvidencePackets();
    res.json({ success: true, data });
  };

  createEvidencePacket = async (req: Request, res: Response): Promise<void> => {
    const reviewerId = await resolveUserId(req);
    const input = createEvidencePacketSchema.parse(req.body);
    const data = await this.service.createEvidencePacket(input, reviewerId);
    res.status(201).json({ success: true, data });
  };

  createCitation = async (req: Request, res: Response): Promise<void> => {
    const reviewerId = await resolveUserId(req);
    const input = createCitationSchema.parse(req.body);
    const data = await this.service.createCitation(input, reviewerId);
    res.status(201).json({ success: true, data });
  };

  getTierDistribution = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getTierDistribution();
    res.json({ success: true, data });
  };

  getRuntimeAudit = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getRuntimeAudit();
    res.json({ success: true, data });
  };
}

export const sourceIntelligenceController = new SourceIntelligenceController();
