import { type CreateInboundLeadDto, type InboundLeadEntity } from '../models/inbound-lead.schema';
import { inboundLeadRepository } from './inbound-lead.repository';

export class InboundLeadService {
  constructor(private readonly repository = inboundLeadRepository) {}

  async list(): Promise<InboundLeadEntity[]> {
    return this.repository.findAll();
  }

  async create(data: CreateInboundLeadDto): Promise<InboundLeadEntity> {
    return this.repository.create(data);
  }
}

export const inboundLeadService = new InboundLeadService();
