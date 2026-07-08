import { prisma } from '../../../lib/prisma';
import { needsBlogImageGeneration } from '../utils/blog-image-s3';
import { ensureBlogImageMetasForGeneration } from './blog-image-meta-sync.service';
import {
  BLOG_HERO_PLACEHOLDER,
  buildBlogHeroImageS3Key,
  generateAndPersistHeroImage,
} from './blog-hero-image.service';
import {
  buildBlogBannerImageS3Key,
  generateAndPersistBannerImage,
} from './blog-banner-image.service';
import {
  buildBodyImageS3Key,
  generateAndPersistBodyImages,
} from './blog-body-image.service';

export type BlogImageSlotAudit = {
  slot: 'hero' | 'banner' | 'body';
  sortOrder?: number;
  imageUrl: string | null;
  needsGeneration: boolean;
};

export type RetryMissingBlogImagesResult = {
  audited: BlogImageSlotAudit[];
  retriedHero: boolean;
  retriedBanner: boolean;
  retriedBodyCount: number;
  warnings: string[];
};

/** Inspect DB URLs + S3 for the asset's current version — used before/after regenerate. */
export async function auditBlogImageSlots(contentAssetId: string): Promise<BlogImageSlotAudit[]> {
  const asset = await prisma.contentAsset.findUnique({
    where: { id: contentAssetId },
    select: { versionNumber: true, heroImageUrl: true },
  });
  if (!asset) return [];

  const versionNumber = asset.versionNumber;
  const audits: BlogImageSlotAudit[] = [];

  const heroNeeds = await needsBlogImageGeneration({
    imageUrl: asset.heroImageUrl,
    contentAssetId,
    versionNumber,
    fallbackKey: buildBlogHeroImageS3Key(contentAssetId, versionNumber),
  });
  audits.push({
    slot: 'hero',
    imageUrl: asset.heroImageUrl,
    needsGeneration:
      heroNeeds || !asset.heroImageUrl || asset.heroImageUrl === BLOG_HERO_PLACEHOLDER,
  });

  const rows = await prisma.contentAssetImageMeta.findMany({
    where: { contentAssetId, versionNumber },
    orderBy: { sortOrder: 'asc' },
  });

  for (const row of rows) {
    const placement = row.placementKey?.toLowerCase() ?? '';
    if (placement === 'hero') continue;

    const fallbackKey =
      placement === 'banner'
        ? buildBlogBannerImageS3Key(contentAssetId, versionNumber)
        : buildBodyImageS3Key(contentAssetId, versionNumber, row.sortOrder);

    const needsGeneration = await needsBlogImageGeneration({
      imageUrl: row.imageUrl,
      contentAssetId,
      versionNumber,
      fallbackKey,
    });

    audits.push({
      slot: placement === 'banner' ? 'banner' : 'body',
      sortOrder: row.sortOrder,
      imageUrl: row.imageUrl,
      needsGeneration,
    });
  }

  return audits;
}

/**
 * After draft save or regenerate (e.g. v1 had no images → v2), fill any slot whose DB URL
 * is missing/placeholder or whose S3 object is absent for the current version.
 */
export async function retryMissingBlogImages(
  contentAssetId: string,
): Promise<RetryMissingBlogImagesResult> {
  const warnings: string[] = [];
  await ensureBlogImageMetasForGeneration(contentAssetId);

  let audited = await auditBlogImageSlots(contentAssetId);
  const anyMissing = audited.some((slot) => slot.needsGeneration);

  if (!anyMissing) {
    return {
      audited,
      retriedHero: false,
      retriedBanner: false,
      retriedBodyCount: 0,
      warnings,
    };
  }

  let retriedHero = false;
  let retriedBanner = false;
  let retriedBodyCount = 0;

  if (audited.some((slot) => slot.slot === 'hero' && slot.needsGeneration)) {
    const hero = await generateAndPersistHeroImage({ contentAssetId, regenerate: true });
    if (hero.warning) warnings.push(hero.warning);
    retriedHero = !hero.skipped;
  }

  if (audited.some((slot) => slot.slot === 'banner' && slot.needsGeneration)) {
    const banner = await generateAndPersistBannerImage({ contentAssetId, regenerate: true });
    if (banner.warning) warnings.push(banner.warning);
    retriedBanner = !banner.skipped;
  }

  const bodyMissing = audited.some((slot) => slot.slot === 'body' && slot.needsGeneration);
  if (bodyMissing) {
    const body = await generateAndPersistBodyImages({ contentAssetId });
    warnings.push(...body.warnings);
    retriedBodyCount = body.generated;
  }

  audited = await auditBlogImageSlots(contentAssetId);
  const stillMissing = audited.filter((slot) => slot.needsGeneration);
  if (stillMissing.length) {
    warnings.push(
      `Image retry incomplete — ${stillMissing.length} slot(s) still missing after generation`,
    );
  }

  return {
    audited,
    retriedHero,
    retriedBanner,
    retriedBodyCount,
    warnings,
  };
}
