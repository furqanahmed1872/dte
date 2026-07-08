import { type Request, type Response } from 'express';
import { webinarPublicService } from '../services/webinar-public.service';

export class WebinarPublicController {
  constructor(private readonly service = webinarPublicService) {}

  list = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.listWebinars();
    res.json({ success: true, data });
  };

  getByIdOrSlug = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getWebinarByIdOrSlug(req.params.idOrSlug as string);
    res.json({ success: true, data });
  };
}

export const webinarPublicController = new WebinarPublicController();
