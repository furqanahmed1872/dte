import { inboundLeadService } from '../../../shared/inbound-lead/services/inbound-lead.service';
import { type InboundLeadEntity } from '../../../shared/inbound-lead/models/inbound-lead.schema';

export class AdminLeadService {
  constructor(private readonly inboundLeads = inboundLeadService) {}

  async listLeads(): Promise<InboundLeadEntity[]> {
    return this.inboundLeads.list();
  }
}

export const adminLeadService = new AdminLeadService();
