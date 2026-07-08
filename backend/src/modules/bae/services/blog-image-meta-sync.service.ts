import { prisma } from '../../../lib/prisma';
import { resolveImageRowsFromDraft } from '../utils/blog-image-meta-sync';

export type SyncBlogImageMetasResult = {
  rowCount: number;
  strippedBody: boolean;
};

/** Backfill image meta rows from draft body when persist missed them (corrupted JSON metadata). */
export async function syncBlogImageMetasForAsset(
  contentAssetId: string,
): Promise<SyncBlogImageMetasResult> {
  const asset = await prisma.contentAsset.findUnique({
    where: { id: contentAssetId },
    select: {
      id: true,
      versionNumber: true,
      contentBody: true,
    },
  });

  if (!asset?.contentBody?.trim()) {
    return { rowCount: 0, strippedBody: false };
  }

  const existing = await prisma.contentAssetImageMeta.findMany({
    where: {
      contentAssetId: asset.id,
      versionNumber: asset.versionNumber,
    },
    orderBy: { sortOrder: 'asc' },
  });

  const { images, bodyWithoutMetadataBlock } = resolveImageRowsFromDraft(
    asset.contentBody,
    existing.map((row) => ({
      imageUrl: row.imageUrl,
      altText: row.altText,
      description: row.description ?? undefined,
      tags: row.tags ?? [],
      placementKey: row.placementKey ?? undefined,
      sectionHeading: row.sectionHeading ?? undefined,
      sortOrder: row.sortOrder,
    })),
  );

  const strippedBody = bodyWithoutMetadataBlock !== asset.contentBody;

  await prisma.$transaction(async (tx) => {
    await tx.contentAssetImageMeta.deleteMany({
      where: { contentAssetId: asset.id, versionNumber: asset.versionNumber },
    });

    if (images.length) {
      await tx.contentAssetImageMeta.createMany({
        data: images.map((img, idx) => ({
          contentAssetId: asset.id,
          versionNumber: asset.versionNumber,
          placementKey: img.placementKey ?? null,
          sectionHeading: img.sectionHeading ?? null,
          imageUrl: img.imageUrl,
          altText: img.altText,
          description: img.description ?? null,
          tags: img.tags ?? [],
          sortOrder: img.sortOrder ?? idx,
        })),
      });
    }

    if (strippedBody) {
      await tx.contentAsset.update({
        where: { id: asset.id },
        data: { contentBody: bodyWithoutMetadataBlock },
      });
    }
  });

  return { rowCount: images.length, strippedBody };
}

export async function pruneStaleImageMetasForAsset(contentAssetId: string): Promise<number> {
  const asset = await prisma.contentAsset.findUnique({
    where: { id: contentAssetId },
    select: { versionNumber: true },
  });
  if (!asset) return 0;

  const result = await prisma.contentAssetImageMeta.deleteMany({
    where: {
      contentAssetId,
      versionNumber: { not: asset.versionNumber },
    },
  });
  return result.count;
}

export async function ensureBlogImageMetasForGeneration(
  contentAssetId: string,
): Promise<number> {
  const result = await syncBlogImageMetasForAsset(contentAssetId);
  return result.rowCount;
}
