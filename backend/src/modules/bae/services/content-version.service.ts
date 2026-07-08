import type { Prisma } from '@prisma/client';
import { prisma } from '../../../lib/prisma';
import { NotFoundError, ValidationError } from '../../../errors/app-error';
import { ContentVersionChangeType } from '../models/enums';
import type { ContentVersionRowDto } from '../models/content-generation.types';

/** Version history unlocks once a regenerate snapshot exists (v1 + v2 rows). */
export const MIN_VERSION_FOR_HISTORY = 2;

/**
 * Content versions are **append-only** — never deleted or overwritten once stored.
 * Users may accumulate many regenerate snapshots (v1…vN) per content asset.
 */
const REGENERATE_HISTORY_TYPES = new Set<string>([
  ContentVersionChangeType.INITIAL,
  ContentVersionChangeType.FULL_REGENERATE,
]);

type AssetSnapshot = {
  id: string;
  versionNumber: number;
  contentTitle: string;
  contentSummary: string | null;
  contentBody: string | null;
  blockAttributions: unknown;
  workPacketData: unknown;
  webinarDeliveryPack: unknown;
};

function toVersionRow(row: {
  versionNumber: number;
  contentTitle: string;
  contentSummary: string | null;
  changeType: string;
  changeNote: string | null;
  sourceVersionNumber: number | null;
  createdAt: Date;
}): ContentVersionRowDto {
  return {
    versionNumber: row.versionNumber,
    contentTitle: row.contentTitle,
    contentSummary: row.contentSummary,
    changeType: row.changeType,
    changeNote: row.changeNote,
    sourceVersionNumber: row.sourceVersionNumber,
    createdAt: row.createdAt.toISOString(),
  };
}

export function resolveNextRegenerateVersion(
  peakStoredVersion: number,
  assetVersion: number,
  stateVersion: number,
): number {
  return Math.max(peakStoredVersion, assetVersion, stateVersion) + 1;
}

export class ContentVersionService {
  async getPeakVersionNumber(contentAssetId: string): Promise<number> {
    const maxRow = await prisma.contentVersion.aggregate({
      where: { contentAssetId },
      _max: { versionNumber: true },
    });
    return maxRow._max.versionNumber ?? 0;
  }

  async resolveNextRegenerateVersionNumber(
    contentAssetId: string,
    assetVersion: number,
    stateVersion: number,
  ): Promise<number> {
    const peak = await this.getPeakVersionNumber(contentAssetId);
    return resolveNextRegenerateVersion(peak, assetVersion, stateVersion);
  }

  async ensureSnapshotForCurrentVersion(
    asset: AssetSnapshot,
    params: {
      changeType: string;
      changeNote?: string;
      sourceVersionNumber?: number;
      createdById?: string;
    },
  ): Promise<void> {
    if (!asset.contentBody?.trim()) return;

    const existing = await prisma.contentVersion.findUnique({
      where: {
        contentAssetId_versionNumber: {
          contentAssetId: asset.id,
          versionNumber: asset.versionNumber,
        },
      },
    });
    if (existing) return;

    await prisma.contentVersion.create({
      data: {
        contentAssetId: asset.id,
        versionNumber: asset.versionNumber,
        contentTitle: asset.contentTitle,
        contentSummary: asset.contentSummary,
        contentBody: asset.contentBody,
        blockAttributions: asset.blockAttributions as Prisma.InputJsonValue | undefined,
        workPacketData: asset.workPacketData as Prisma.InputJsonValue | undefined,
        webinarDeliveryPack: asset.webinarDeliveryPack as Prisma.InputJsonValue | undefined,
        changeType: params.changeType,
        changeNote: params.changeNote ?? null,
        sourceVersionNumber: params.sourceVersionNumber ?? null,
        createdById: params.createdById ?? null,
      },
    });
  }

  async ensureInitialVersionIfMissing(contentAssetId: string): Promise<void> {
    const asset = await prisma.contentAsset.findUnique({
      where: { id: contentAssetId },
      select: {
        id: true,
        versionNumber: true,
        contentTitle: true,
        contentSummary: true,
        contentBody: true,
        blockAttributions: true,
        workPacketData: true,
        webinarDeliveryPack: true,
      },
    });
    if (!asset?.contentBody?.trim()) return;

    const count = await prisma.contentVersion.count({ where: { contentAssetId } });
    if (count > 0) return;

    await this.ensureSnapshotForCurrentVersion(asset, {
      changeType: ContentVersionChangeType.INITIAL,
      changeNote: 'Original draft',
    });
  }

  async listVersions(contentAssetId: string): Promise<ContentVersionRowDto[]> {
    await this.ensureInitialVersionIfMissing(contentAssetId);

    const rows = await prisma.contentVersion.findMany({
      where: {
        contentAssetId,
        changeType: { in: [...REGENERATE_HISTORY_TYPES] },
      },
      orderBy: { versionNumber: 'asc' },
      select: {
        versionNumber: true,
        contentTitle: true,
        contentSummary: true,
        changeType: true,
        changeNote: true,
        sourceVersionNumber: true,
        createdAt: true,
      },
    });
    return rows.map(toVersionRow);
  }

  async getVersionBody(contentAssetId: string, versionNumber: number) {
    const row = await prisma.contentVersion.findUnique({
      where: {
        contentAssetId_versionNumber: { contentAssetId, versionNumber },
      },
    });
    if (!row) throw new NotFoundError(`Version v${versionNumber} not found`);
    return row;
  }

  async recordNewVersion(params: {
    contentAssetId: string;
    versionNumber: number;
    contentTitle: string;
    contentSummary: string | null;
    contentBody: string;
    blockAttributions?: unknown;
    workPacketData?: unknown;
    webinarDeliveryPack?: unknown;
    changeType: string;
    changeNote?: string;
    sourceVersionNumber?: number;
    createdById?: string;
  }) {
    const existing = await prisma.contentVersion.findUnique({
      where: {
        contentAssetId_versionNumber: {
          contentAssetId: params.contentAssetId,
          versionNumber: params.versionNumber,
        },
      },
    });
    if (existing) {
      throw new ValidationError(
        `Version v${params.versionNumber} already exists — stored versions are never overwritten`,
      );
    }

    await prisma.contentVersion.create({
      data: {
        contentAssetId: params.contentAssetId,
        versionNumber: params.versionNumber,
        contentTitle: params.contentTitle,
        contentSummary: params.contentSummary,
        contentBody: params.contentBody,
        blockAttributions: params.blockAttributions as Prisma.InputJsonValue | undefined,
        workPacketData: params.workPacketData as Prisma.InputJsonValue | undefined,
        webinarDeliveryPack: params.webinarDeliveryPack as Prisma.InputJsonValue | undefined,
        changeType: params.changeType,
        changeNote: params.changeNote ?? null,
        sourceVersionNumber: params.sourceVersionNumber ?? null,
        createdById: params.createdById ?? null,
      },
    });
  }

  /** Switch active draft to a stored snapshot — all versions remain in the DB. */
  async rollbackToVersion(params: {
    contentAssetId: string;
    targetVersionNumber: number;
    createdById?: string;
  }): Promise<{ versionNumber: number; restoredFromVersion: number }> {
    const asset = await prisma.contentAsset.findUnique({ where: { id: params.contentAssetId } });
    if (!asset) throw new NotFoundError('Content asset not found');

    const target = await this.getVersionBody(params.contentAssetId, params.targetVersionNumber);

    if (!REGENERATE_HISTORY_TYPES.has(target.changeType)) {
      throw new ValidationError(`Version v${params.targetVersionNumber} is not restorable`);
    }

    if (asset.versionNumber === params.targetVersionNumber) {
      throw new ValidationError(`Already on version v${params.targetVersionNumber}`);
    }

    const restoreData: Prisma.ContentAssetUpdateInput = {
      contentTitle: target.contentTitle,
      contentSummary: target.contentSummary,
      contentBody: target.contentBody,
      blockAttributions: target.blockAttributions as Prisma.InputJsonValue | undefined,
      workPacketData: target.workPacketData as Prisma.InputJsonValue | undefined,
      webinarDeliveryPack: target.webinarDeliveryPack as Prisma.InputJsonValue | undefined,
      versionNumber: params.targetVersionNumber,
    };

    const revisionRecord = await prisma.approvalRecord.findFirst({
      where: {
        contentId: params.contentAssetId,
        approvalStatus: 'REVISION_REQUIRED',
        approvalNotes: { not: null },
      },
      orderBy: { createdAt: 'desc' },
      select: { approvalNotes: true },
    });

    if (revisionRecord?.approvalNotes?.trim() && target.workPacketData) {
      const wp = target.workPacketData as { revisionNote?: string };
      restoreData.workPacketData = {
        ...wp,
        revisionNote: wp.revisionNote?.trim() || revisionRecord.approvalNotes.trim(),
      } as Prisma.InputJsonValue;
    }

    await prisma.contentAsset.update({
      where: { id: asset.id },
      data: restoreData,
    });

    return {
      versionNumber: params.targetVersionNumber,
      restoredFromVersion: params.targetVersionNumber,
    };
  }
}

export const contentVersionService = new ContentVersionService();
