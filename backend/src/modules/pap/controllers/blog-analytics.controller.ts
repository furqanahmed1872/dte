import { type Request, type Response } from 'express';
import type { CreateBlogAnalyticsEventInput } from '../models/blog-analytics.schema';
import { blogAnalyticsService } from '../services/blog-analytics.service';
import { buildPapBlogBeaconScript } from '../utils/pap-blog-beacon-script';

export class BlogAnalyticsController {
  constructor(private readonly service = blogAnalyticsService) {}

  recordEvent = async (req: Request, res: Response): Promise<void> => {
    const input = req.body as CreateBlogAnalyticsEventInput;
    const event = await this.service.recordEvent(input);

    res.status(201).json({
      success: true,
      data: event,
    });
  };

  getBeaconScript = (_req: Request, res: Response): void => {
    res.type('application/javascript');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(buildPapBlogBeaconScript());
  };
}

export const blogAnalyticsController = new BlogAnalyticsController();
