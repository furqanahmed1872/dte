import { type Request, type Response } from 'express';
import { toInboundLeadResponse } from '../../../shared/inbound-lead/controllers/inbound-lead.controller';
import { adminLeadService } from '../services/lead.service';

export class AdminLeadController {
  constructor(private readonly service = adminLeadService) {}

  listLeads = async (_req: Request, res: Response): Promise<void> => {
    const leads = await this.service.listLeads();

    res.status(200).json({
      success: true,
      data: leads.map(toInboundLeadResponse),
    });
  };
}

export const adminLeadController = new AdminLeadController();
