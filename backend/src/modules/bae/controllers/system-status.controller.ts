import type { Request, Response } from 'express';
import { getLlmStatus } from '../services/openrouter-status.service';

export class SystemStatusController {
  getLlmStatus = async (_req: Request, res: Response): Promise<void> => {
    const bypassCache = _req.query.refresh === 'true';
    const data = await getLlmStatus({ bypassCache });
    res.json({ success: true, data });
  };
}

export const systemStatusController = new SystemStatusController();
