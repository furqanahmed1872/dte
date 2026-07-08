import { type Request, type Response } from 'express';
import { healthService } from '../services/health.service';

export class HealthController {
  constructor(private readonly service = healthService) {}

  getHealth = async (_req: Request, res: Response): Promise<void> => {
    const status = await this.service.checkDatabase();
    const timestamp = new Date().toISOString();

    if (status === 'healthy') {
      res.status(200).json({
        success: true,
        status,
        timestamp,
        uptime: process.uptime(),
        llmConfigured: this.service.isLlmConfigured(),
      });
      return;
    }

    res.status(503).json({
      success: false,
      status,
      timestamp,
    });
  };
}

export const healthController = new HealthController();
