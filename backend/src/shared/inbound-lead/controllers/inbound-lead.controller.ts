import { type InboundLeadEntity, type InboundLeadResponse } from '../models/inbound-lead.schema';

export function toInboundLeadResponse(lead: InboundLeadEntity): InboundLeadResponse {
  return {
    id: lead.id,
    fullName: lead.fullName,
    email: lead.email,
    phone: lead.phone,
    companyName: lead.companyName,
    serviceInterest: lead.serviceInterest,
    message: lead.message,
    source: lead.source,
    emailConsent: lead.emailConsent,
    smsConsent: lead.smsConsent,
    createdAt: lead.createdAt.toISOString(),
  };
}
