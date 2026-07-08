import { type Request, type Response } from 'express';
import { toInboundLeadResponse } from '../../../shared/inbound-lead/controllers/inbound-lead.controller';
import { type CreateLeadInput } from '../models/lead.schema';
import { papLeadService } from '../services/lead.service';

export class PapLeadController {
  constructor(private readonly service = papLeadService) {}

  createLead = async (req: Request, res: Response): Promise<void> => {
    const input = req.body as CreateLeadInput;
    const lead = await this.service.createLead(input);

    res.status(201).json({
      success: true,
      data: toInboundLeadResponse(lead),
    });
  };
}

export const papLeadController = new PapLeadController();
