import { type Request, type Response } from 'express';
import { type AuthenticatedRequest } from '../../../shared/auth/services/auth.guard';
import { NotFoundError, UnauthorizedError } from '../../../errors/app-error';
import { type PermissionLevel } from '../../bae/models/enums';
import { resolveUserActor } from '../../bae/services/actor-resolver';
import { articleListQuerySchema } from '../models/article-publish.schema';
import { articlePublishService } from '../services/article-publish.service';

async function resolveActor(req: Request) {
  const email = (req as AuthenticatedRequest).user?.email;
  if (!email) throw new UnauthorizedError('Authentication required');
  const userActor = await resolveUserActor(email);
  return {
    userId: userActor.userId,
    permissionLevel: userActor.permissionLevel as PermissionLevel,
  };
}

export class ArticlePublishController {
  constructor(private readonly service = articlePublishService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const query = articleListQuerySchema.parse(req.query ?? {});
    const data = await this.service.listArticles(query);
    res.json({ success: true, data });
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getArticle(req.params.id as string);
    if (!data) throw new NotFoundError(`Article ${req.params.id as string} not found`);
    res.json({ success: true, data });
  };

  publish = async (req: Request, res: Response): Promise<void> => {
    const actor = await resolveActor(req);
    const data = await this.service.publishArticle(req.params.id as string, actor);
    res.json({ success: true, data });
  };
}

export const articlePublishController = new ArticlePublishController();
