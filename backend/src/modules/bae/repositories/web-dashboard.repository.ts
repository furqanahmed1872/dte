import { prisma } from '../../../lib/prisma';
import type { Prisma } from '@prisma/client';
import { DestinationType, PlatformName, PublishStatus } from '../models/enums';
import type { WebAssetRowDto } from '../models/web-crm-dashboard.types';
import { toDashboardStatusLabel } from '../utils/dashboard-status';
import { countInternalLinks } from '../utils/internal-link-count';

const DESTINATION_WEB_TYPES = [
  DestinationType.BOOKING_PAGE,
  DestinationType.LANDING_PAGE,
  DestinationType.LEAD_MAGNET,
  DestinationType.PROOF_BEFORE_AUTOMATION_PAGE,
  DestinationType.SERVICE_PAGE,
] as string[];

const contentSelect = {
  id: true,
  contentType: true,
  contentTitle: true,
  contentSummary: true,
  contentBody: true,
  riskLevel: true,
  archivedFlag: true,
  destinationId: true,
  topic: { select: { status: true, targetAudience: true } },
  destination: { select: { destinationUrl: true, seoCluster: true } },
  cta: { select: { ctaText: true, trackingCode: true, destination: { select: { destinationUrl: true } } } },
  platformPacks: {
    where: { platformName: PlatformName.BLOG },
    orderBy: { publishedAt: 'desc' as const },
    take: 1,
    select: { platformUrl: true, publishedAt: true, publishStatus: true },
  },
  approvalRecords: {
    orderBy: { approvedAt: 'desc' as const },
    take: 1,
    select: {
      approvalStatus: true,
      approvedAt: true,
      approver: { select: { userName: true } },
    },
  },
  _count: { select: { originatingLeads: true } },
} satisfies Prisma.ContentAssetSelect;

type ContentRow = Prisma.ContentAssetGetPayload<{ select: typeof contentSelect }>;

function resolveUrlLiveStatus(
  url: string | null | undefined,
  publishedAt: Date | null | undefined,
  publishStatus: string | undefined,
  dashboardStatus: string,
): WebAssetRowDto['urlLiveStatus'] {
  if (!url?.trim()) return 'unpublished';
  if (publishedAt || publishStatus === PublishStatus.PUBLISHED) return 'live';
  if (['Published', 'Analytics Active', 'Scheduled'].includes(dashboardStatus)) return 'live';
  return 'unpublished';
}

function formatApprovalStatus(status: string): string {
  if (status === 'APPROVED') return 'Approved for publish';
  if (status === 'REVISION_REQUIRED') return 'Revision required';
  if (status === 'PENDING') return 'Pending review';
  return status;
}

function contentAssetToRow(asset: ContentRow): WebAssetRowDto {
  const blogPack = asset.platformPacks[0];
  const url =
    blogPack?.platformUrl ??
    asset.destination?.destinationUrl ??
    '';
  const dashboardStatus = toDashboardStatusLabel(asset.topic.status);
  const publishedAt = blogPack?.publishedAt?.toISOString();
  const approval = asset.approvalRecords[0];

  return {
    id: asset.id,
    title: asset.contentTitle,
    contentType: asset.contentType,
    url,
    seoCluster: asset.destination?.seoCluster ?? '—',
    dashboardStatus,
    publishedAt,
    ctaLabel: asset.cta?.ctaText ?? null,
    ctaUrl: asset.cta?.destination?.destinationUrl ?? asset.destination?.destinationUrl ?? null,
    targetAudience: asset.topic.targetAudience,
    riskLevel: asset.riskLevel,
    urlLiveStatus: resolveUrlLiveStatus(url, blogPack?.publishedAt, blogPack?.publishStatus, dashboardStatus),
    internalLinkCount: countInternalLinks(asset.contentBody),
    pageSummary: asset.contentSummary,
    attributedLeadCount: asset._count.originatingLeads,
    approvalRecord: approval?.approvedAt
      ? {
          approver: approval.approver?.userName ?? 'CPA Reviewer',
          approvedAt: approval.approvedAt.toISOString(),
          status: formatApprovalStatus(approval.approvalStatus),
        }
      : null,
  };
}

function destinationStatusLabel(status: string): string {
  if (status === 'ARCHIVED' || status === 'INACTIVE') return 'Archived';
  return 'Published';
}

function destinationToRow(
  dest: Prisma.DestinationGetPayload<{
    include: {
      campaign: { select: { campaignName: true } };
      ctas: { take: 1; select: { ctaText: true; destination: { select: { destinationUrl: true } } } };
    };
  }>,
  leadCount: number,
): WebAssetRowDto {
  const cta = dest.ctas[0];
  const dashboardStatus = destinationStatusLabel(dest.destinationStatus);

  return {
    id: dest.id,
    title: dest.destinationName,
    contentType: 'LANDING_PAGE',
    url: dest.destinationUrl,
    seoCluster: dest.seoCluster ?? '—',
    dashboardStatus,
    publishedAt: dest.destinationStatus === 'ACTIVE' ? dest.updatedAt.toISOString() : undefined,
    ctaLabel: cta?.ctaText ?? null,
    ctaUrl: cta?.destination?.destinationUrl ?? dest.destinationUrl,
    targetAudience: dest.associatedServiceLine,
    riskLevel: 'LOW',
    urlLiveStatus: dest.destinationStatus === 'ACTIVE' ? 'live' : 'unpublished',
    internalLinkCount: 0,
    pageSummary: dest.associatedServiceLine,
    attributedLeadCount: leadCount,
    approvalRecord: null,
  };
}

export class WebDashboardRepository {
  async listWebAssets(): Promise<WebAssetRowDto[]> {
    const [contentAssets, destinations] = await Promise.all([
      prisma.contentAsset.findMany({
        where: {
          archivedFlag: false,
          contentType: { in: ['BLOG', 'LANDING_PAGE'] },
        },
        select: contentSelect,
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.destination.findMany({
        where: {
          destinationType: { in: DESTINATION_WEB_TYPES },
          destinationStatus: { not: 'ARCHIVED' },
        },
        include: {
          campaign: { select: { campaignName: true } },
          ctas: {
            take: 1,
            select: { ctaText: true, destination: { select: { destinationUrl: true } } },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    const contentDestinationIds = new Set(
      contentAssets.map((a) => a.destinationId).filter((id): id is string => id != null),
    );

    const rows: WebAssetRowDto[] = contentAssets.map(contentAssetToRow);

    for (const dest of destinations) {
      if (contentDestinationIds.has(dest.id)) continue;
      rows.push(destinationToRow(dest, 0));
    }

    return rows.sort((a, b) => a.title.localeCompare(b.title));
  }
}

export const webDashboardRepository = new WebDashboardRepository();
