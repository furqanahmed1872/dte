import { type Request, type Response } from 'express';
import { analyticsDashboardService } from '../services/analytics-dashboard.service';

export class AnalyticsDashboardController {
  constructor(private readonly service = analyticsDashboardService) {}

  getAnalytics = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getAnalyticsDashboard();
    res.json({ success: true, data });
  };

  getExecutiveSummary = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getExecutiveSummary();
    res.json({ success: true, data });
  };

  getExecutiveQueues = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getExecutiveQueues();
    res.json({ success: true, data });
  };
}

export const analyticsDashboardController = new AnalyticsDashboardController();
