import { prisma } from '../../../lib/prisma';
import type { Prisma } from '@prisma/client';
import {
  ApprovalStatus,
  ContentLifecycleState,
  PlatformName,
  PublishStatus,
  ScheduleStatus,
} from '../models/enums';
import type { CalendarEventDto, PlatformPackRowDto } from '../models/platform-pack.types';

const APPROVED_TOPIC_STATUSES = [
  ContentLifecycleState.APPROVED,
  ContentLifecycleState.SCHEDULED,
  ContentLifecycleState.PUBLISHED,
  ContentLifecycleState.ANALYTICS_ACTIVE,
  ContentLifecycleState.OPTIMIZATION_REVIEW,
] as string[];

/** Phase 1 publish scope — website blog + webinar (no social packs in UI or PAP handoff). */
const PAP_PUBLISH_PLATFORMS = [PlatformName.BLOG, PlatformName.WEBINAR] as const;

const packInclude = {
  contentAsset: {
    select: {
      id: true,
      contentTitle: true,
      evidencePacketId: true,
      topicId: true,
      campaign: { select: { campaignName: true } },
      topic: { select: { status: true } },
    },
  },
  cta: { select: { ctaText: true, trackingCode: true } },
  destination: { select: { destinationName: true, destinationUrl: true } },
} satisfies Prisma.PlatformPackInclude;

type PackRow = Prisma.PlatformPackGetPayload<{ include: typeof packInclude }>;

function toPackRowDto(pack: PackRow): PlatformPackRowDto {
  return {
    id: pack.id,
    contentId: pack.contentId,
    contentTitle: pack.contentAsset.contentTitle,
    platform: pack.platformName as PlatformPackRowDto['platform'],
    platformCopy: pack.platformCopy,
    scheduleStatus: pack.scheduleStatus as PlatformPackRowDto['scheduleStatus'],
    publishStatus: pack.publishStatus as PlatformPackRowDto['publishStatus'],
    analyticsStatus: pack.analyticsStatus,
    scheduledAt: pack.scheduledAt?.toISOString() ?? null,
    publishedAt: pack.publishedAt?.toISOString() ?? null,
    platformUrl: pack.platformUrl,
    papIngestId: pack.papIngestId,
    ctaText: pack.cta?.ctaText ?? null,
    destinationName: pack.destination?.destinationName ?? null,
    destinationUrl: pack.destination?.destinationUrl ?? null,
    trackingCode: pack.cta?.trackingCode ?? null,
    needsReview: pack.publishStatus === PublishStatus.DRAFT,
    campaignName: pack.contentAsset.campaign?.campaignName ?? null,
  };
}

function approvedPackWhere(): Prisma.PlatformPackWhereInput {
  return {
    platformName: { in: [...PAP_PUBLISH_PLATFORMS] },
    contentAsset: {
      archivedFlag: false,
      topic: { status: { in: APPROVED_TOPIC_STATUSES } },
      approvalRecords: { some: { approvalStatus: ApprovalStatus.APPROVED } },
    },
  };
}

export class PlatformPackRepository {
  async listDashboardPacks(): Promise<PlatformPackRowDto[]> {
    const packs = await prisma.platformPack.findMany({
      where: approvedPackWhere(),
      include: packInclude,
      orderBy: [{ contentAsset: { contentTitle: 'asc' } }, { platformName: 'asc' }],
    });
    return packs.map(toPackRowDto);
  }

  async listByContentId(contentId: string): Promise<PlatformPackRowDto[]> {
    const packs = await prisma.platformPack.findMany({
      where: {
        contentId,
        contentAsset: approvedPackWhere().contentAsset,
      },
      include: packInclude,
      orderBy: { platformName: 'asc' },
    });
    return packs.map(toPackRowDto);
  }

  async findById(id: string): Promise<PackRow | null> {
    return prisma.platformPack.findFirst({
      where: { id, ...approvedPackWhere() },
      include: packInclude,
    });
  }

  async findDtoById(id: string): Promise<PlatformPackRowDto | null> {
    const pack = await this.findById(id);
    return pack ? toPackRowDto(pack) : null;
  }

  async findByIdForSend(id: string): Promise<PackRow | null> {
    return prisma.platformPack.findFirst({
      where: { id, platformName: { in: [...PAP_PUBLISH_PLATFORMS] } },
      include: packInclude,
    });
  }

  async listCalendarEvents(): Promise<CalendarEventDto[]> {
    const packs = await prisma.platformPack.findMany({
      where: {
        ...approvedPackWhere(),
        scheduledAt: { not: null },
        scheduleStatus: { in: [ScheduleStatus.SCHEDULED, ScheduleStatus.RESCHEDULED] },
        publishStatus: { not: PublishStatus.PUBLISHED },
      },
      include: packInclude,
      orderBy: { scheduledAt: 'asc' },
    });

    return packs
      .filter((p) => p.scheduledAt)
      .map((pack) => ({
        id: pack.id,
        platformPackId: pack.id,
        title: pack.contentAsset.contentTitle,
        platform: pack.platformName as CalendarEventDto['platform'],
        campaignName: pack.contentAsset.campaign?.campaignName ?? null,
        scheduledAt: pack.scheduledAt!.toISOString(),
        publishStatus: pack.publishStatus as CalendarEventDto['publishStatus'],
        scheduleStatus: pack.scheduleStatus as CalendarEventDto['scheduleStatus'],
        papIngestId: pack.papIngestId,
      }));
  }

  async listDueForPublish(now: Date): Promise<PackRow[]> {
    return prisma.platformPack.findMany({
      where: {
        ...approvedPackWhere(),
        scheduledAt: { lte: now },
        scheduleStatus: { in: [ScheduleStatus.SCHEDULED, ScheduleStatus.RESCHEDULED] },
        publishStatus: {
          in: [
            PublishStatus.APPROVED,
            PublishStatus.SCHEDULED,
            PublishStatus.SENT_TO_PAP,
            PublishStatus.FAILED,
          ],
        },
      },
      include: packInclude,
    });
  }

  async findPublishablePackByContentId(
    contentId: string,
    platformName: string,
  ): Promise<PackRow | null> {
    if (!(PAP_PUBLISH_PLATFORMS as readonly string[]).includes(platformName)) {
      return null;
    }
    return prisma.platformPack.findFirst({
      where: { contentId, platformName },
      include: packInclude,
    });
  }

  /** @deprecated Use listDueForPublish — kept for transitional references */
  async listDueForSend(now: Date): Promise<PackRow[]> {
    return this.listDueForPublish(now);
  }

  async getLatestApprovalId(contentId: string): Promise<string | null> {
    const record = await prisma.approvalRecord.findFirst({
      where: { contentId, approvalStatus: ApprovalStatus.APPROVED },
      orderBy: { approvedAt: 'desc' },
      select: { id: true },
    });
    return record?.id ?? null;
  }
}

export const platformPackRepository = new PlatformPackRepository();
