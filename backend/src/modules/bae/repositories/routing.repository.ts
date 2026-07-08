import { prisma } from '../../../lib/prisma';
import type { Prisma } from '@prisma/client';
import type { DestinationDto, RoutingCtaRowDto, RoutingStatus } from '../models/routing.types';
import type { DestinationStatus } from '../models/enums';
import { toFunnelStageLabel } from '../utils/funnel-labels';
import type { WorkPacketData } from '../models/work-packet.types';

const queueSelect = {
  id: true,
  topicId: true,
  contentTitle: true,
  riskLevel: true,
  ctaId: true,
  destinationId: true,
  workPacketId: true,
  workPacketData: true,
  cta: {
    select: {
      id: true,
      ctaText: true,
      ctaType: true,
      trackingCode: true,
    },
  },
  destination: {
    select: {
      id: true,
      destinationName: true,
      destinationUrl: true,
      destinationType: true,
    },
  },
  approvalRecords: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
    select: { approvalStatus: true },
  },
} satisfies Prisma.ContentAssetSelect;

type QueueRow = Prisma.ContentAssetGetPayload<{ select: typeof queueSelect }>;

function parseWorkPacketData(value: unknown): WorkPacketData | null {
  if (!value || typeof value !== 'object') return null;
  return value as WorkPacketData;
}

export function computeRoutingStatus(asset: {
  ctaId: string | null;
  destinationId: string | null;
  workPacketId: string | null;
}): RoutingStatus {
  if (asset.ctaId && asset.destinationId) return 'ASSIGNED';
  if (asset.workPacketId) return 'NEEDS_REVIEW';
  return 'UNASSIGNED';
}

function toDestinationDto(row: {
  id: string;
  destinationType: string;
  destinationName: string;
  destinationUrl: string;
  destinationStatus: string;
  associatedServiceLine: string | null;
  seoCluster: string | null;
  campaignId: string | null;
  createdAt: Date;
  updatedAt: Date;
}): DestinationDto {
  return {
    id: row.id,
    destinationType: row.destinationType as DestinationDto['destinationType'],
    destinationName: row.destinationName,
    destinationUrl: row.destinationUrl,
    destinationStatus: row.destinationStatus as DestinationDto['destinationStatus'],
    associatedServiceLine: row.associatedServiceLine,
    seoCluster: row.seoCluster,
    campaignId: row.campaignId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toQueueRow(asset: QueueRow): RoutingCtaRowDto {
  const wp = parseWorkPacketData(asset.workPacketData);
  const funnelCode = wp?.contentStrategy?.funnelStage;
  const ctaText = asset.cta?.ctaText ?? wp?.ctaLabel ?? '';
  const destinationName = asset.destination?.destinationName ?? '';
  const destinationUrl = asset.destination?.destinationUrl ?? wp?.ctaDestinationUrl ?? '';
  const destinationType = (asset.destination?.destinationType ??
    'BOOKING_PAGE') as RoutingCtaRowDto['destinationType'];
  const ctaType = (asset.cta?.ctaType ?? 'BOOK_CONSULTATION') as RoutingCtaRowDto['ctaType'];

  return {
    id: asset.id,
    topicId: asset.topicId,
    contentTitle: asset.contentTitle,
    ctaText,
    ctaType,
    destinationName,
    destinationType,
    destinationUrl,
    funnelStage: toFunnelStageLabel(funnelCode),
    trackingCode: asset.cta?.trackingCode ?? '',
    riskLevel: asset.riskLevel as RoutingCtaRowDto['riskLevel'],
    routingStatus: computeRoutingStatus(asset),
    approvalStatus: asset.approvalRecords[0]?.approvalStatus ?? 'PENDING',
    ctaId: asset.ctaId,
    destinationId: asset.destinationId,
  };
}

export class RoutingRepository {
  async listRoutingQueue(): Promise<RoutingCtaRowDto[]> {
    const assets = await prisma.contentAsset.findMany({
      where: {
        archivedFlag: false,
        workPacketId: { not: null },
      },
      select: queueSelect,
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });

    return assets.map(toQueueRow);
  }

  async listDestinations(status?: DestinationStatus): Promise<DestinationDto[]> {
    const rows = await prisma.destination.findMany({
      where: status ? { destinationStatus: status } : undefined,
      orderBy: [{ destinationStatus: 'asc' }, { destinationName: 'asc' }],
    });
    return rows.map(toDestinationDto);
  }

  async getDestinationById(id: string): Promise<DestinationDto | null> {
    const row = await prisma.destination.findUnique({ where: { id } });
    return row ? toDestinationDto(row) : null;
  }

  async createDestination(data: Prisma.DestinationCreateInput) {
    const row = await prisma.destination.create({ data });
    return toDestinationDto(row);
  }

  async updateDestination(id: string, data: Prisma.DestinationUpdateInput) {
    const row = await prisma.destination.update({ where: { id }, data });
    return toDestinationDto(row);
  }

  async retireDestination(id: string) {
    const row = await prisma.destination.update({
      where: { id },
      data: { destinationStatus: 'ARCHIVED' },
    });
    return toDestinationDto(row);
  }

  async countDestinationUsage(id: string): Promise<number> {
    const [contentCount, ctaCount] = await Promise.all([
      prisma.contentAsset.count({ where: { destinationId: id, archivedFlag: false } }),
      prisma.cta.count({ where: { destinationId: id } }),
    ]);
    return contentCount + ctaCount;
  }
}

export const routingRepository = new RoutingRepository();
