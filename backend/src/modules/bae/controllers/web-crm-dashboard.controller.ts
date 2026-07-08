import { type Request, type Response } from 'express';
import { webCrmDashboardService } from '../services/web-crm-dashboard.service';
import {
  screenIssuesQuerySchema,
  updateCrmLeadSchema,
} from '../models/web-crm-dashboard.schema';

export class WebCrmDashboardController {
  constructor(private readonly service = webCrmDashboardService) {}

  listWebAssets = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.listWebAssets();
    res.json({ success: true, data });
  };

  listCrmAttribution = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.listCrmAttribution();
    res.json({ success: true, data });
  };

  updateCrmLead = async (req: Request, res: Response): Promise<void> => {
    const input = updateCrmLeadSchema.parse(req.body ?? {});
    const data = await this.service.updateCrmLead(req.params.id as string, input);
    res.json({ success: true, data });
  };

  listScreenIssues = async (req: Request, res: Response): Promise<void> => {
    const query = screenIssuesQuerySchema.parse(req.query);
    const data = await this.service.listScreenIssues(query.context);
    res.json({ success: true, data });
  };
}

export const webCrmDashboardController = new WebCrmDashboardController();
