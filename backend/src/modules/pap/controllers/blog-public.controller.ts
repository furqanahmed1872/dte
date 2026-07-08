import { type Request, type Response } from 'express';
import { blogPublicService } from '../services/blog-public.service';

export class BlogPublicController {
  constructor(private readonly service = blogPublicService) {}

  list = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.listBlogs();
    res.json({ success: true, data });
  };

  getByIdOrSlug = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getBlogByIdOrSlug(req.params.idOrSlug as string);
    res.json({ success: true, data });
  };
}

export const blogPublicController = new BlogPublicController();
