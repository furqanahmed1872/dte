import { logger } from '../../../config/logger';
import { inboundLeadService } from '../../../shared/inbound-lead/services/inbound-lead.service';
import { type InboundLeadEntity } from '../../../shared/inbound-lead/models/inbound-lead.schema';
import { type CreateLeadInput } from '../models/lead.schema';
import { sendLeadFormEmails } from '../../../lib/email.service';

export class PapLeadService {
  constructor(private readonly inboundLeads = inboundLeadService) {}

  async createLead(input: CreateLeadInput): Promise<InboundLeadEntity> {
    const lead = await this.inboundLeads.create(input);

    logger.info('PAP lead created', {
      leadId: lead.id,
      email: lead.email,
      source: lead.source,
    });

    // Send emails asynchronously (don't wait for them)
    const nameParts = input.fullName.split(' ');
    const firstName = String(nameParts[0] || '');
    const lastName = String(nameParts.slice(1).join(' ') || '');

    sendLeadFormEmails(lead.email, input.fullName, firstName, {
      first_name: firstName,
      last_name: lastName,
      company_name: String(process.env.COMPANY_NAME || 'Peach State CPA'),
      website_url: String(process.env.WEBSITE_URL || 'https://yourdomain.com'),
      website_host: String(process.env.WEBSITE_HOST || 'yourdomain.com'),
      support_email: String(process.env.SUPPORT_EMAIL || 'support@yourdomain.com'),
      phone: String(process.env.PHONE || '(123) 456-7890'),
      phone_href: `tel:${String(process.env.PHONE_HREF || '1234567890')}`,
      address: String(process.env.ADDRESS || 'Your Address'),
      tagline: String(process.env.TAGLINE || 'Your tagline here'),
      current_year: new Date().getFullYear(),
      inquiry_subject: input.serviceInterest || null,
      message: input.message || null,
      source: String(input.source),
      submitted_at: new Date().toLocaleString(),
      marketing_opt_in: input.emailConsent || false,
      sms_opt_in: input.smsConsent || false,
    }).catch((error) => {
      logger.error('Failed to send lead form emails', { error, leadId: lead.id });
    });

    return lead;
  }
}

export const papLeadService = new PapLeadService();
