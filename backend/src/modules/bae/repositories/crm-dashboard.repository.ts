import { prisma } from '../../../lib/prisma';
import type { Prisma } from '@prisma/client';
import { NotFoundError } from '../../../errors/app-error';
import type { CrmAttributionRowDto } from '../models/web-crm-dashboard.types';
import type { UpdateCrmLeadInput } from '../models/web-crm-dashboard.schema';
import { toUiLeadStatus, normalizeLeadStatusForStorage } from '../utils/lead-status-map';

function formatPlatformLabel(platform: string | null | undefined): string | null {
  if (!platform) return null;
  return platform
    .split('_')
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');
}

function leadToRow(
  lead: Prisma.LeadGetPayload<{ include: typeof leadInclude }>,
): CrmAttributionRowDto {
  const content = lead.originatingContent;
  const consultation = lead.consultations[0];
  const campaignName =
    content?.campaign?.campaignName ??
    content?.topic?.campaignLinks[0]?.campaign.campaignName ??
    null;
  const destinationUrl = content?.destination?.destinationUrl ?? null;
  const ctaLabel = content?.cta?.ctaText ?? null;
  const contentTitle = content?.contentTitle ?? '—';

  return {
    id: lead.id,
    leadName: lead.leadName ?? '—',
    leadEmail: lead.leadEmail ?? '—',
    leadPhone: lead.leadPhone,
    leadStatus: toUiLeadStatus(lead.leadStatus),
    leadSource: lead.leadSource,
    originatingContent: contentTitle,
    originatingPlatform: lead.originatingPlatform ?? 'BLOG',
    originatingCta: lead.originatingCta ?? content?.cta?.trackingCode ?? '—',
    serviceInterest: lead.serviceInterest ?? consultation?.serviceInterest ?? '—',
    consultationDate: consultation?.consultationDate?.toISOString(),
    firstTouchPlatform: formatPlatformLabel(lead.originatingPlatform),
    firstTouchContent: contentTitle !== '—' ? contentTitle : null,
    firstTouchDate: lead.createdAt.toISOString(),
    lastTouch: formatPlatformLabel(lead.originatingPlatform),
    destinationUrl,
    campaignLabel: campaignName,
    ctaLabel,
    ctaId: lead.originatingCta ?? content?.cta?.trackingCode ?? null,
    businessName: null,
    role: null,
    location: null,
    urgency: null,
    qualified:
      lead.leadStatus === 'QUALIFIED' || lead.leadStatus === 'CLIENT_CONVERTED'
        ? true
        : lead.leadStatus === 'CLOSED_LOST'
          ? false
          : null,
    followUpOwner: consultation?.assignedOwner ?? null,
    notes: consultation?.notes ?? lead.description,
    consultationOutcome: consultation?.outcomeStatus ?? null,
    estimatedValue: null,
    revenueConfirmed: null,
    statusUpdatedAt: lead.updatedAt.toISOString(),
    capturedAt: lead.createdAt.toISOString(),
  };
}

const leadInclude = {
  originatingContent: {
    select: {
      contentTitle: true,
      campaign: { select: { campaignName: true } },
      topic: {
        select: {
          campaignLinks: {
            take: 1,
            select: { campaign: { select: { campaignName: true } } },
          },
        },
      },
      destination: { select: { destinationUrl: true } },
      cta: { select: { ctaText: true, trackingCode: true } },
    },
  },
  consultations: {
    orderBy: { consultationDate: 'desc' as const },
    take: 1,
  },
} as const;

export class CrmDashboardRepository {
  private async fetchLead(id: string) {
    return prisma.lead.findUnique({
      where: { id },
      include: leadInclude,
    });
  }

  async listLeads(): Promise<CrmAttributionRowDto[]> {
    const leads = await prisma.lead.findMany({
      include: leadInclude,
      orderBy: { createdAt: 'desc' },
    });
    return leads.map((lead) => leadToRow(lead));
  }

  async updateLead(id: string, input: UpdateCrmLeadInput): Promise<CrmAttributionRowDto> {
    const existing = await this.fetchLead(id);
    if (!existing) throw new NotFoundError('Lead not found');

    const leadData: {
      leadStatus?: string;
      description?: string | null;
      updatedAt: Date;
    } = { updatedAt: new Date() };

    if (input.leadStatus != null) {
      leadData.leadStatus = normalizeLeadStatusForStorage(input.leadStatus);
    }
    if (input.notes !== undefined) {
      leadData.description = input.notes;
    }

    await prisma.lead.update({
      where: { id },
      data: leadData,
    });

    const consultation = existing.consultations[0];
    if (
      consultation &&
      (input.followUpOwner !== undefined ||
        input.consultationOutcome !== undefined ||
        input.notes !== undefined)
    ) {
      await prisma.consultation.update({
        where: { id: consultation.id },
        data: {
          ...(input.followUpOwner !== undefined ? { assignedOwner: input.followUpOwner } : {}),
          ...(input.consultationOutcome !== undefined
            ? { outcomeStatus: input.consultationOutcome }
            : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
        },
      });
    } else if (
      !consultation &&
      (input.followUpOwner != null || input.notes != null || input.consultationOutcome != null)
    ) {
      await prisma.consultation.create({
        data: {
          leadId: id,
          consultationType: 'INITIAL',
          consultationStatus: 'OPEN',
          assignedOwner: input.followUpOwner ?? null,
          notes: input.notes ?? null,
          outcomeStatus: input.consultationOutcome ?? null,
        },
      });
    }

    const refreshed = await this.fetchLead(id);
    if (!refreshed) throw new NotFoundError('Lead not found after update');
    return leadToRow(refreshed);
  }
}

export const crmDashboardRepository = new CrmDashboardRepository();
