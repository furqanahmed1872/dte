import { prisma } from '../../../lib/prisma';
import { uploadObject } from '../../../lib/s3-client';
import { isImageGenConfigured } from '../../../config/env';
import { needsBlogImageGeneration } from '../utils/blog-image-s3';
import { buildBannerImagePrompt } from '../utils/build-banner-image-prompt';
import { parseContentBodyFrontmatter, readFrontmatterScalar } from '../utils/draft-meta';
import { formatCategoryLabels } from '../utils/category-labels';
import { BLOG_IMAGE_SPECS } from '../utils/blog-image-specs';
import type { HeroImagePromptContext } from '../utils/build-hero-image-prompt';
import { generateImageFromPrompt } from './openrouter-image.client';

export type GenerateAndPersistBannerImageInput = {
  contentAssetId: string;
  regenerate?: boolean;
};

export type GenerateAndPersistBannerImageResult = {
  bannerImageUrl?: string;
  skipped: boolean;
  warning?: string;
};

function buildS3Key(contentAssetId: string, versionNumber: number): string {
  return `bae/blog-images/${contentAssetId}/v${versionNumber}/banner.jpg`;
}

export { buildS3Key as buildBlogBannerImageS3Key };

function resolvePromptContext(asset: {
  contentTitle: string;
  contentSummary: string | null;
  contentBody: string | null;
  topic: { topicTitle: string; topicSummary: string | null; topicCategories: string[] };
}): HeroImagePromptContext {
  const parsed = asset.contentBody ? parseContentBodyFrontmatter(asset.contentBody) : null;
  const frontmatter = parsed?.frontmatter ?? '';

  return {
    contentTitle:
      readFrontmatterScalar(frontmatter, 'title') || asset.contentTitle || asset.topic.topicTitle,
    topicSummary:
      readFrontmatterScalar(frontmatter, 'excerpt') ||
      asset.contentSummary ||
      asset.topic.topicSummary,
    category:
      readFrontmatterScalar(frontmatter, 'category') ||
      formatCategoryLabels(asset.topic.topicCategories),
    topicCategories: asset.topic.topicCategories,
  };
}

export async function generateAndPersistBannerImage(
  input: GenerateAndPersistBannerImageInput,
): Promise<GenerateAndPersistBannerImageResult> {
  const asset = await prisma.contentAsset.findUnique({
    where: { id: input.contentAssetId },
    select: {
      id: true,
      contentTitle: true,
      contentSummary: true,
      contentBody: true,
      versionNumber: true,
      topic: {
        select: {
          topicTitle: true,
          topicSummary: true,
          topicCategories: true,
        },
      },
    },
  });

  if (!asset) {
    return { skipped: true, warning: 'Content asset not found for banner image generation' };
  }

  const bannerRow = await prisma.contentAssetImageMeta.findFirst({
    where: {
      contentAssetId: asset.id,
      versionNumber: asset.versionNumber,
      placementKey: 'banner',
    },
  });

  if (bannerRow) {
    const bannerNeedsGeneration = await needsBlogImageGeneration({
      imageUrl: bannerRow.imageUrl,
      contentAssetId: asset.id,
      versionNumber: asset.versionNumber,
      fallbackKey: buildS3Key(asset.id, asset.versionNumber),
    });
    if (!bannerNeedsGeneration) {
      return { skipped: true, bannerImageUrl: bannerRow.imageUrl };
    }
  }

  if (!isImageGenConfigured()) {
    return {
      skipped: true,
      warning: 'Banner image generation skipped — OpenRouter or S3 is not configured',
    };
  }

  try {
    const prompt = buildBannerImagePrompt(resolvePromptContext(asset));
    const spec = BLOG_IMAGE_SPECS.banner;
    const { buffer, contentType } = await generateImageFromPrompt(prompt, {
      aspectRatio: spec.aspectRatio,
      imageSize: spec.imageSize,
      appTitle: 'AEL BAE Banner Images',
    });
    const key = buildS3Key(asset.id, asset.versionNumber);
    const bannerImageUrl = await uploadObject(key, buffer, contentType || 'image/jpeg');

    if (bannerRow) {
      await prisma.contentAssetImageMeta.update({
        where: { id: bannerRow.id },
        data: { imageUrl: bannerImageUrl },
      });
    } else {
      await prisma.contentAssetImageMeta.create({
        data: {
          contentAssetId: asset.id,
          versionNumber: asset.versionNumber,
          placementKey: 'banner',
          imageUrl: bannerImageUrl,
          altText: `Banner for ${asset.contentTitle}`,
          description: 'Wide article detail page banner image.',
          tags: [],
          sortOrder: 1,
        },
      });
    }

    return { skipped: false, bannerImageUrl };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Banner image generation failed';
    return {
      skipped: true,
      warning: `Banner image generation failed: ${message}`,
    };
  }
}
