import { prisma } from '../../../lib/prisma';
import type { Prisma } from '@prisma/client';
import type { ApprovalCenterRowDto } from '../models/approval-center.types';
import type { WorkPacketData } from '../models/work-packet.types';
import {
  ctaRoutingService,
  resolveCanonicalCtaDestinationUrl,
  shouldNormalizeCtaDestinationUrl,
} from '../services/cta-routing.service';
import { formatCategoryLabels } from '../utils/category-labels';
import { resolveDisplayApprovalStatus } from '../utils/resolve-approval-status';
import { resolveRevisionNote } from '../utils/resolve-revision-note';
import { stripHtmlForDisplay } from '../utils/excerpt';

function parseWorkPacketData(value: unknown): WorkPacketData | null {
  if (!value || typeof value !== 'object') return null;
  return value as WorkPacketData;
}

function mapOpenIssues(
  workPacketId: string,
  contentAssetId: string,
  contentTitle: string,
  issues: WorkPacketData['openIssues'],
): ApprovalCenterRowDto['openIssues'] {
  return issues.map((issue) => ({
    workPacketId,
    title: contentTitle,
    issueType: issue.type,
    description: issue.description,
    actionNeeded: issue.actionNeeded,
    itemId: contentAssetId,
  }));
}

const assetSelect = {
  id: true,
  topicId: true,
  contentType: true,
  contentTitle: true,
  contentBody: true,
  contentSummary: true,
  versionNumber: true,
  evidencePacketId: true,
  workPacketId: true,
  workPacketData: true,
  riskLevel: true,
  blockAttributions: true,
  updatedAt: true,
  topic: { select: { topicCategories: true, status: true } },
  cta: { select: { ctaText: true } },
  destination: { select: { destinationUrl: true, destinationStatus: true } },
  destinationId: true,
  evidencePacket: {
    select: {
      businessKey: true,
      authorityLevelSummary: true,
      jurisdictionScope: true,
      freshnessStatus: true,
      confidenceClassification: true,
      contradictionStatus: true,
      updatedAt: true,
    },
  },
  approvalRecords: {
    orderBy: { createdAt: 'desc' as const },
    take: 5,
    include: {
      approver: { select: { userName: true } },
    },
  },
} satisfies Prisma.ContentAssetSelect;

type AssetRow = Prisma.ContentAssetGetPayload<{ select: typeof assetSelect }>;

function parseBlockAttributions(value: unknown): ApprovalCenterRowDto['blockAttributions'] {
  if (!Array.isArray(value)) return [];
  return value as ApprovalCenterRowDto['blockAttributions'];
}

async function loadSourcePreviews(
  topicId: string,
  evidencePacketId: string | null,
): Promise<NonNullable<ApprovalCenterRowDto['selectedSources']>> {
  const packet = evidencePacketId
    ? await prisma.evidencePacket.findUnique({
        where: { id: evidencePacketId },
        include: {
          authoritySourceLinks: { include: { authoritySource: { include: { source: true } } } },
        },
      })
    : null;

  const sources =
    packet?.authoritySourceLinks
      .map((l) => l.authoritySource.source)
      .filter((s): s is NonNullable<typeof s> => s != null) ?? [];

  if (!sources.length) return [];

  const previews: NonNullable<ApprovalCenterRowDto['selectedSources']> = [];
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

function toApprovalRowBase(asset: AssetRow): ApprovalCenterRowDto | null {
  const wp = parseWorkPacketData(asset.workPacketData);
  if (!asset.workPacketId || !wp) return null;

  const latestApproval = asset.approvalRecords[0];
  const approvalStatus = resolveDisplayApprovalStatus({
    topicStatus: asset.topic.status,
    recordStatus: latestApproval?.approvalStatus,
    modifiedAfterApproval: wp.modifiedAfterApproval,
  });

  const evidencePacket = wp.evidenceSummary
    ? {
        evidencePacketId: wp.evidenceSummary.evidencePacketId,
        authorityLevel: wp.evidenceSummary.authorityLevel,
        jurisdiction: wp.evidenceSummary.jurisdiction,
        sourceFreshness: wp.evidenceSummary.sourceFreshness,
        confidenceClassification: wp.evidenceSummary.confidenceClassification,
        permittedClaims: wp.evidenceSummary.permittedClaims,
        blockedClaims: wp.evidenceSummary.blockedClaims,
        contradictionStatus: wp.evidenceSummary.contradictionStatus,
        lastValidated: wp.evidenceSummary.lastValidated,
      }
    : undefined;

  const platformKey = asset.contentType === 'WEBINAR' ? 'WEBINAR' : 'BLOG';
  const storedDestinationUrl = wp.ctaDestinationUrl ?? asset.destination?.destinationUrl ?? '';
  const destinationUrl = shouldNormalizeCtaDestinationUrl(platformKey, storedDestinationUrl)
    ? resolveCanonicalCtaDestinationUrl(platformKey)
    : storedDestinationUrl;

  return {
    id: asset.id,
    contentTitle: asset.contentTitle,
    platform: platformKey,
    draftExcerpt: wp.draftExcerpt,
    sourceSupport: wp.sourceSupport,
    sourceAuthorityLevel: wp.sourceAuthorityLevel,
    sourceFreshness: wp.sourceFreshness,
    claimSensitivity: wp.claimSensitivity ?? asset.riskLevel,
    claimMap: wp.claimMap ?? [],
    ctaText: wp.ctaLabel ?? asset.cta?.ctaText ?? '',
    destinationUrl,
    destinationStatus: asset.destination?.destinationStatus ?? null,
    destinationId: asset.destinationId,
    reviewerName: wp.reviewerName,
    approverName: wp.approverName,
    approvalStatus,
    submittedAt: wp.submittedAt ?? asset.updatedAt.toISOString(),
    workPacketId: asset.workPacketId,
    versionNumber: asset.versionNumber,
    evidencePacketId: asset.evidencePacketId,
    evidencePacket,
    approvalRecord:
      latestApproval?.approvalStatus === 'APPROVED' && latestApproval.approvedAt
        ? {
            approver: latestApproval.approver?.userName ?? wp.approverName,
            timestamp: latestApproval.approvedAt.toISOString(),
            versionApproved: latestApproval.approvedVersion ?? asset.versionNumber,
            workPacketId: asset.workPacketId,
          }
        : undefined,
    auditTrail: wp.auditTrail ?? [],
    openIssues: mapOpenIssues(asset.workPacketId, asset.id, asset.contentTitle, wp.openIssues ?? []),
    isLocked: wp.isLocked,
    modifiedAfterApproval: wp.modifiedAfterApproval,
    revisionNote: resolveRevisionNote({
      workPacketData: wp,
      topicStatus: asset.topic.status,
      approvalRecords: asset.approvalRecords.map((record) => ({
        approvalStatus: record.approvalStatus,
        approvalNotes: record.approvalNotes ?? null,
      })),
    }) ?? undefined,
    fullDraftContent: asset.contentBody ?? '',
    voiceCheck: wp.voiceCheck,
    confidentialityCheck: wp.confidentialityCheck,
    platformPacks: wp.platformPacks,
  };
}

async function toApprovalRow(asset: AssetRow): Promise<ApprovalCenterRowDto | null> {
  const base = toApprovalRowBase(asset);
  if (!base) return null;

  const [selectedSources, platformPack] = await Promise.all([
    loadSourcePreviews(asset.topicId, asset.evidencePacketId),
    prisma.platformPack.findFirst({
      where: {
        contentId: asset.id,
        platformName: { in: ['BLOG', 'WEBINAR'] },
      },
      select: { platformUrl: true, publishStatus: true },
      orderBy: { updatedAt: 'desc' },
    }),
  ]);

  const platformPostUrl =
    platformPack?.publishStatus === 'PUBLISHED' && platformPack.platformUrl
      ? platformPack.platformUrl
      : null;

  return {
    ...base,
    platformPostUrl,
    contentSummary: asset.contentSummary,
    categoryLabel: formatCategoryLabels(asset.topic.topicCategories ?? []),
    blockAttributions: parseBlockAttributions(asset.blockAttributions),
    selectedSources,
  };
}

export class ApprovalCenterRepository {
  private ctaRepairDone = false;

  async listApprovalQueue(): Promise<ApprovalCenterRowDto[]> {
    if (!this.ctaRepairDone) {
      this.ctaRepairDone = true;
      await ctaRoutingService.repairStaleContentCtaRouting().catch(() => undefined);
    }

    const assets = await prisma.contentAsset.findMany({
      where: {
        archivedFlag: false,
        workPacketId: { not: null },
      },
      select: assetSelect,
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });

    return Promise.all(
      assets.map((asset) => toApprovalRow(asset)),
    ).then((rows) => rows.filter((row): row is ApprovalCenterRowDto => row !== null));
  }

  async getByContentAssetId(id: string): Promise<ApprovalCenterRowDto | null> {
    const asset = await prisma.contentAsset.findUnique({
      where: { id },
      select: assetSelect,
    });
    if (!asset) return null;
    return toApprovalRow(asset);
  }

  async updateWorkPacketData(contentAssetId: string, data: WorkPacketData): Promise<void> {
    await prisma.contentAsset.update({
      where: { id: contentAssetId },
      data: { workPacketData: data as object },
    });
  }

  async getWorkPacketData(contentAssetId: string): Promise<WorkPacketData | null> {
    const asset = await prisma.contentAsset.findUnique({
      where: { id: contentAssetId },
      select: { workPacketData: true },
    });
    return parseWorkPacketData(asset?.workPacketData);
  }
}

export const approvalCenterRepository = new ApprovalCenterRepository();
