import { prisma } from '../../../lib/prisma';
import type { Prisma } from '@prisma/client';
import type { ContentQueueQuery } from '../models/content-generation.schema';
import type {
  ContentDetailDto,
  ContentQueueRowDto,
  DraftImageMetaDto,
  DraftBlockAttributionDto,
  TopicIntakeRowDto,
} from '../models/content-generation.types';
import { isWebinarDeliveryPack } from '../utils/webinar-delivery-parser';
import type { WebinarDeliveryPackDto } from '../models/webinar-delivery.types';
import { toDashboardStatusLabel } from '../utils/dashboard-status';
import { formatCategoryLabels } from '../utils/category-labels';
import { isUsableExcerpt, stripHtmlForDisplay } from '../utils/excerpt';
import { toFunnelStageLabel } from '../utils/funnel-labels';
import { resolveImageRowsFromDraft } from '../utils/blog-image-meta-sync';
import { getActiveEvidencePacket } from '../services/evidence-packet.service';
import { computeRoutingStatus } from './routing.repository';
import type { WorkPacketData } from '../models/work-packet.types';
import { resolveDisplayApprovalStatus } from '../utils/resolve-approval-status';
import { resolveRevisionNote } from '../utils/resolve-revision-note';

const assetSelect = {
  id: true,
  topicId: true,
  contentType: true,
  contentTitle: true,
  contentSummary: true,
  contentBody: true,
  heroImageUrl: true,
  riskLevel: true,
  evidencePacketId: true,
  versionNumber: true,
  blockAttributions: true,
  webinarDeliveryPack: true,
  workPacketId: true,
  workPacketData: true,
  ctaId: true,
  destinationId: true,
  updatedAt: true,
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
  topic: {
    select: {
      topicTitle: true,
      status: true,
      topicCategories: true,
      campaignLinks: {
        take: 1,
        select: { campaign: { select: { campaignName: true } } },
      },
    },
  },
  campaign: { select: { campaignName: true } },
  platformPacks: { select: { id: true } },
  approvalRecords: {
    orderBy: { createdAt: 'desc' as const },
    take: 5,
    select: { approvalStatus: true, approvalNotes: true, updatedAt: true },
  },
  imageMetas: {
    select: {
      imageUrl: true,
      altText: true,
      description: true,
      tags: true,
      placementKey: true,
      sectionHeading: true,
      sortOrder: true,
      versionNumber: true,
    },
    orderBy: { sortOrder: 'asc' as const },
  },
} satisfies Prisma.ContentAssetSelect;

type AssetRow = Prisma.ContentAssetGetPayload<{ select: typeof assetSelect }>;

function parseWorkPacketReady(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;
  const wp = data as { qaStatus?: string; submittedAt?: string };
  return wp.qaStatus === 'PASSED' && Boolean(wp.submittedAt);
}

function toQueueRow(asset: AssetRow): ContentQueueRowDto {
  const campaignName =
    asset.campaign?.campaignName ??
    asset.topic.campaignLinks[0]?.campaign.campaignName ??
    '';

  const wp =
    asset.workPacketData && typeof asset.workPacketData === 'object'
      ? (asset.workPacketData as WorkPacketData)
      : null;

  return {
    id: asset.id,
    topicId: asset.topicId,
    title: asset.contentTitle,
    contentType: asset.contentType,
    dashboardStatus: toDashboardStatusLabel(asset.topic.status),
    platformVersions: asset.platformPacks.length,
    approvalStatus: resolveDisplayApprovalStatus({
      topicStatus: asset.topic.status,
      recordStatus: asset.approvalRecords[0]?.approvalStatus,
      modifiedAfterApproval: wp?.modifiedAfterApproval,
    }),
    topicStatus: asset.topic.status,
    versionNumber: asset.versionNumber,
    riskLevel: asset.riskLevel,
    campaignName,
    updatedAt: asset.updatedAt.toISOString(),
    workPacketId: asset.workPacketId,
    approvalQueueReady: parseWorkPacketReady(asset.workPacketData),
  };
}

export class ContentGenerationRepository {
  async listTopics(limit = 100): Promise<TopicIntakeRowDto[]> {
    const topics = await prisma.topic.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        primarySource: { select: { id: true, sourceName: true } },
        sourceLinks: { include: { source: { select: { id: true, sourceName: true } } } },
        campaignLinks: {
          take: 1,
          select: { campaign: { select: { campaignName: true } } },
        },
        fetchLogs: {
          take: 10,
          orderBy: { fetchedAt: 'desc' },
          select: { excerptText: true },
        },
        contentAssets: {
          where: { archivedFlag: false },
          orderBy: { updatedAt: 'desc' },
          take: 1,
          select: { id: true },
        },
      },
    });

    return topics.map((topic) => ({
      id: topic.id,
      title: topic.topicTitle,
      topicType: topic.topicType,
      status: topic.status,
      dashboardStatus: toDashboardStatusLabel(topic.status),
      authorityScore: topic.authorityScore ? Number(topic.authorityScore) : 0,
      seoScore: topic.seoScore ? Number(topic.seoScore) : 0,
      urgencyScore: topic.urgencyScore ? Number(topic.urgencyScore) : 0,
      sourceName:
        topic.sourceLinks.length > 0
          ? topic.sourceLinks.map((l) => l.source.sourceName).join(', ')
          : (topic.primarySource?.sourceName ?? 'Agent will select'),
      sourceId: topic.sourceLinks[0]?.source.id ?? topic.primarySource?.id,
      campaignName: topic.campaignLinks[0]?.campaign.campaignName,
      createdAt: topic.createdAt.toISOString(),
      generationStatus: 'IDLE' as const,
      hasEvidence: topic.fetchLogs.some((l) => isUsableExcerpt(l.excerptText)),
      hasDraft: topic.contentAssets.length > 0,
      contentAssetId: topic.contentAssets[0]?.id,
      topicCategories: topic.topicCategories ?? [],
      categoryLabel: formatCategoryLabels(topic.topicCategories ?? []),
    }));
  }

  async listQueue(query: ContentQueueQuery): Promise<ContentQueueRowDto[]> {
    const where: Prisma.ContentAssetWhereInput = { archivedFlag: false };
    if (query.contentType) where.contentType = query.contentType;
    if (query.status) where.topic = { status: query.status };

    const rows = await prisma.contentAsset.findMany({
      where,
      select: assetSelect,
      orderBy: { updatedAt: 'desc' },
      take: query.limit,
    });

    return rows.map(toQueueRow);
  }

  async getById(id: string): Promise<ContentDetailDto | null> {
    const asset = await prisma.contentAsset.findUnique({
      where: { id },
      select: assetSelect,
    });
    if (!asset) return null;

    const topicCategories = asset.topic.topicCategories ?? [];
    const selectedSources = await this.loadSourcePreviews(asset.topicId, asset.evidencePacketId);
    const blockAttributions = this.parseBlockAttributions(asset.blockAttributions);
    const wp =
      asset.workPacketData && typeof asset.workPacketData === 'object'
        ? (asset.workPacketData as WorkPacketData)
        : null;
    const revisionNote = resolveRevisionNote({
      workPacketData: wp,
      topicStatus: asset.topic.status,
      approvalRecords: asset.approvalRecords,
    });

    return {
      ...toQueueRow(asset),
      contentSummary: asset.contentSummary,
      contentBody: asset.contentBody,
      evidencePacketId: asset.evidencePacketId,
      versionNumber: asset.versionNumber,
      topicStatus: asset.topic.status,
      topicTitle: asset.topic.topicTitle,
      topicCategories,
      categoryLabel: formatCategoryLabels(topicCategories),
      selectedSources,
      blockAttributions,
      images: this.parseImageMetas(asset),
      warnings: [],
      ctaId: asset.ctaId,
      destinationId: asset.destinationId,
      ctaText: asset.cta?.ctaText ?? wp?.ctaLabel ?? null,
      ctaType: asset.cta?.ctaType ?? null,
      destinationName: asset.destination?.destinationName ?? null,
      destinationUrl: asset.destination?.destinationUrl ?? wp?.ctaDestinationUrl ?? null,
      destinationType: asset.destination?.destinationType ?? null,
      trackingCode: asset.cta?.trackingCode ?? null,
      funnelStage: toFunnelStageLabel(wp?.contentStrategy?.funnelStage),
      routingStatus: computeRoutingStatus(asset),
      heroImageUrl: asset.heroImageUrl,
      webinarDeliveryPack: this.parseWebinarDeliveryPack(asset.webinarDeliveryPack),
      revisionNote,
    };
  }

  private parseWebinarDeliveryPack(value: unknown): WebinarDeliveryPackDto | null {
    return isWebinarDeliveryPack(value) ? value : null;
  }

  private parseBlockAttributions(value: unknown): DraftBlockAttributionDto[] {
    if (!Array.isArray(value)) return [];
    return value as DraftBlockAttributionDto[];
  }

  private parseImageMetas(asset: AssetRow): DraftImageMetaDto[] {
    const fromDb = asset.imageMetas
      .filter((img) => img.versionNumber === asset.versionNumber)
      .map((img) => ({
        imageUrl: img.imageUrl,
        altText: img.altText,
        description: img.description ?? undefined,
        tags: img.tags ?? [],
        placementKey: img.placementKey ?? undefined,
        sectionHeading: img.sectionHeading ?? undefined,
        sortOrder: img.sortOrder,
      }));

    let images =
      fromDb.length || !asset.contentBody?.trim()
        ? fromDb
        : resolveImageRowsFromDraft(asset.contentBody).images.map((img) => ({
            imageUrl: img.imageUrl,
            altText: img.altText,
            description: img.description,
            tags: img.tags,
            placementKey: img.placementKey,
            sectionHeading: img.sectionHeading,
            sortOrder: img.sortOrder,
          }));

    if (asset.heroImageUrl && asset.heroImageUrl !== '/assets/images/blogs/blog-placeholder.jpg') {
      const heroIdx = images.findIndex((img) => img.placementKey?.toLowerCase() === 'hero');
      if (heroIdx >= 0) {
        images = images.map((img, idx) =>
          idx === heroIdx ? { ...img, imageUrl: asset.heroImageUrl! } : img,
        );
      }
    }

    return images;
  }

  private async loadSourcePreviews(
    topicId: string,
    evidencePacketId: string | null,
  ): Promise<ContentDetailDto['selectedSources']> {
    const packet =
      evidencePacketId != null
        ? await prisma.evidencePacket.findUnique({
            where: { id: evidencePacketId },
            include: {
              authoritySourceLinks: { include: { authoritySource: { include: { source: true } } } },
            },
          })
        : await getActiveEvidencePacket(topicId);

    const sources =
      packet?.authoritySourceLinks
        .map((l) => l.authoritySource.source)
        .filter((s): s is NonNullable<typeof s> => s != null) ?? [];

    if (!sources.length) return [];

    const previews: ContentDetailDto['selectedSources'] = [];
    for (const source of sources) {
      const log = await prisma.sourceFetchLog.findFirst({
        where: { topicId, sourceId: source.id, excerptText: { not: null } },
        orderBy: { fetchedAt: 'desc' },
      });
      const raw = log?.excerptText ?? '';
      const cleaned = stripHtmlForDisplay(raw);
      const rawPayload = log?.rawPayload as { title?: string; h1?: string[] } | null;
      previews.push({
        fetchLogId: log?.id,
        sourceRef: `S${previews.length + 1}`,
        sourceName: source.sourceName,
        businessKey: source.businessKey ?? 'UNKNOWN',
        sourceTier: source.sourceTier,
        excerptPreview: cleaned.slice(0, 280) || 'No excerpt on file',
        fullExcerpt: cleaned || undefined,
        sourceUrl: log?.fetchUrl ?? source.primaryUrl ?? source.sourceUrl ?? null,
        pageTitle: rawPayload?.title ?? rawPayload?.h1?.[0] ?? null,
        fetchedAt: log?.fetchedAt.toISOString() ?? null,
        parserUsed: log?.parserUsed ?? null,
      });
    }
    return previews;
  }

  async findLatestAssetForTopic(topicId: string) {
    return prisma.contentAsset.findFirst({
      where: { topicId, archivedFlag: false },
      orderBy: { versionNumber: 'desc' },
    });
  }

  async findAssetTopicId(contentAssetId: string) {
    return prisma.contentAsset.findUnique({
      where: { id: contentAssetId },
      select: { topicId: true },
    });
  }

  async upsertDraft(params: {
    topicId: string;
    contentType: string;
    title: string;
    summary: string;
    body: string;
    evidencePacketId: string;
    riskLevel: string;
    regenerate: boolean;
    existingAssetId?: string;
    versionNumber: number;
  }) {
    if (params.existingAssetId && !params.regenerate) {
      return prisma.contentAsset.update({
        where: { id: params.existingAssetId },
        data: {
          contentType: params.contentType,
          contentTitle: params.title,
          contentSummary: params.summary,
          contentBody: params.body,
          evidencePacketId: params.evidencePacketId,
          riskLevel: params.riskLevel,
        },
      });
    }

    if (params.existingAssetId && params.regenerate) {
      return prisma.contentAsset.update({
        where: { id: params.existingAssetId },
        data: {
          contentType: params.contentType,
          contentTitle: params.title,
          contentSummary: params.summary,
          contentBody: params.body,
          evidencePacketId: params.evidencePacketId,
          riskLevel: params.riskLevel,
          versionNumber: params.versionNumber + 1,
        },
      });
    }

    return prisma.contentAsset.create({
      data: {
        topicId: params.topicId,
        contentType: params.contentType,
        contentTitle: params.title,
        contentSummary: params.summary,
        contentBody: params.body,
        evidencePacketId: params.evidencePacketId,
        riskLevel: params.riskLevel,
        approvalRequired: true,
        versionNumber: 1,
      },
    });
  }
}

export const contentGenerationRepository = new ContentGenerationRepository();
