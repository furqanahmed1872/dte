import { type Prisma } from '@prisma/client';
import { prisma } from '../../../lib/prisma';
import { type CreateInboundLeadDto, type InboundLeadEntity } from '../models/inbound-lead.schema';

const inboundLeadSelect = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  companyName: true,
  serviceInterest: true,
  message: true,
  source: true,
  emailConsent: true,
  smsConsent: true,
  createdAt: true,
} satisfies Prisma.InboundLeadSelect;

type InboundLeadRecord = Prisma.InboundLeadGetPayload<{ select: typeof inboundLeadSelect }>;

/** PAP form + Admin dashboard — backed by `inbound_leads` (distinct from BAE CRM `leads`). */
export class InboundLeadRepository {
  async findAll(): Promise<InboundLeadEntity[]> {
    const rows = await prisma.inboundLead.findMany({
      select: inboundLeadSelect,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toEntity);
  }

  async create(data: CreateInboundLeadDto): Promise<InboundLeadEntity> {
    const row = await prisma.inboundLead.create({
      data,
      select: inboundLeadSelect,
    });
    return toEntity(row);
  }
}

function toEntity(row: InboundLeadRecord): InboundLeadEntity {
  return { ...row };
}

export const inboundLeadRepository = new InboundLeadRepository();
