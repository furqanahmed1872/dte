import type { DraftLengthTier } from './draft-length-target';

export type BlogImageRole = 'hero' | 'banner' | 'body';

/** Default body image count when length tier is unknown (repair / legacy sync). */
export const BLOG_IMAGE_BODY_MIN_COUNT = 3;

/** Body images per draft length tier (hero + banner are always 1 each). */
export const BLOG_BODY_IMAGE_COUNT_BY_TIER: Record<DraftLengthTier, number> = {
  BRIEF: 1,
  STANDARD: 2,
  DETAILED: 3,
  COMPREHENSIVE: 3,
};

/** @deprecated Use bodyImageCountForLengthTier — kept for callers without tier context. */
export const BLOG_IMAGE_MIN_COUNT = 2 + BLOG_IMAGE_BODY_MIN_COUNT;

export function bodyImageCountForLengthTier(tier?: DraftLengthTier | null): number {
  if (!tier) return BLOG_IMAGE_BODY_MIN_COUNT;
  return BLOG_BODY_IMAGE_COUNT_BY_TIER[tier];
}

export function minimumBlogImageCountForLengthTier(tier?: DraftLengthTier | null): number {
  return 2 + bodyImageCountForLengthTier(tier);
}

export function formatBlogImageMetadataGuidance(tier: DraftLengthTier): string {
  const bodyCount = bodyImageCountForLengthTier(tier);
  const total = 2 + bodyCount;
  return (
    `**Image metadata (REQUIRED):** Include **${total}** images in the JSON block — ` +
    `1 hero, 1 banner, and **${bodyCount}** body image(s) mapped to distinct \`##\` sections.\n` +
    `- Alt text: describe a **real-world photographic scene** (workspace, documents, environment) — ` +
    `never use words like chart, infographic, diagram, or dashboard.\n` +
    `- Each image needs a unique visual angle; do not repeat the same scene across hero, banner, and body.`
  );
}

export type BlogImageGenerationSpec = {
  aspectRatio: '16:9' | '4:3' | '3:2' | '21:9' | '1:1';
  imageSize: '1K' | '2K';
};

export const BLOG_IMAGE_SPECS: Record<BlogImageRole, BlogImageGenerationSpec> = {
  /** Featured card / compact list thumbnail — tighter crop than banner. */
  hero: { aspectRatio: '4:3', imageSize: '1K' },
  /** Full-width article detail page banner — cinematic wide crop. */
  banner: { aspectRatio: '21:9', imageSize: '1K' },
  /** Inline section illustrations inside article body. */
  body: { aspectRatio: '16:9', imageSize: '1K' },
};

export function isHeroPlacement(placementKey?: string | null): boolean {
  return placementKey?.toLowerCase() === 'hero';
}

export function isBannerPlacement(placementKey?: string | null): boolean {
  return placementKey?.toLowerCase() === 'banner';
}

export function isBodyPlacement(placementKey?: string | null): boolean {
  const placement = placementKey?.toLowerCase() ?? '';
  return placement !== 'hero' && placement !== 'banner';
}
