import { prisma } from '../../../lib/prisma';
import { uploadObject } from '../../../lib/s3-client';
import { isImageGenConfigured } from '../../../config/env';
import { buildHeroImagePrompt, type HeroImagePromptContext } from '../utils/build-hero-image-prompt';
import {
  patchContentBodyImage,
  parseContentBodyFrontmatter,
  readFrontmatterScalar,
} from '../utils/draft-meta';
import { formatCategoryLabels } from '../utils/category-labels';
import { BLOG_IMAGE_SPECS } from '../utils/blog-image-specs';
import { needsBlogImageGeneration } from '../utils/blog-image-s3';
import { generateImageFromPrompt } from './openrouter-image.client';

export const BLOG_HERO_PLACEHOLDER = '/assets/images/blogs/blog-placeholder.jpg';

export type GenerateAndPersistHeroImageInput = {
  contentAssetId: string;
  regenerate?: boolean;
};

export type GenerateAndPersistHeroImageResult = {
  heroImageUrl?: string;
  skipped: boolean;
  warning?: string;
};

function buildS3Key(contentAssetId: string, versionNumber: number): string {
  return `bae/blog-images/${contentAssetId}/v${versionNumber}.jpg`;
}

export { buildS3Key as buildBlogHeroImageS3Key };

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

export async function generateAndPersistHeroImage(
  input: GenerateAndPersistHeroImageInput,
): Promise<GenerateAndPersistHeroImageResult> {
  const asset = await prisma.contentAsset.findUnique({
    where: { id: input.contentAssetId },
    select: {
      id: true,
      contentTitle: true,
      contentSummary: true,
      contentBody: true,
      heroImageUrl: true,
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
    return { skipped: true, warning: 'Content asset not found for hero image generation' };
  }

  const heroNeedsGeneration = await needsBlogImageGeneration({
    imageUrl: asset.heroImageUrl,
    contentAssetId: asset.id,
    versionNumber: asset.versionNumber,
    fallbackKey: buildS3Key(asset.id, asset.versionNumber),
  });

  if (!heroNeedsGeneration) {
    return { skipped: true, heroImageUrl: asset.heroImageUrl ?? undefined };
  }

  if (!isImageGenConfigured()) {
    return {
      skipped: true,
      warning: 'Hero image generation skipped — OpenRouter or S3 is not configured',
    };
  }

  try {
    const prompt = buildHeroImagePrompt(resolvePromptContext(asset));
    const spec = BLOG_IMAGE_SPECS.hero;
    const { buffer, contentType } = await generateImageFromPrompt(prompt, {
      aspectRatio: spec.aspectRatio,
      imageSize: spec.imageSize,
      appTitle: 'AEL BAE Hero Images',
    });
    const key = buildS3Key(asset.id, asset.versionNumber);
    const heroImageUrl = await uploadObject(key, buffer, contentType || 'image/jpeg');

    const contentBody = asset.contentBody
      ? patchContentBodyImage(asset.contentBody, heroImageUrl)
      : asset.contentBody;

    await prisma.contentAsset.update({
      where: { id: asset.id },
      data: {
        heroImageUrl,
        ...(contentBody ? { contentBody } : {}),
      },
    });

    await prisma.contentAssetImageMeta.updateMany({
      where: {
        contentAssetId: asset.id,
        versionNumber: asset.versionNumber,
        placementKey: 'hero',
      },
      data: { imageUrl: heroImageUrl },
    });

    return { skipped: false, heroImageUrl };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Hero image generation failed';
    return {
      skipped: true,
      warning: `Hero image generation failed: ${message}`,
    };
  }
}

export { buildHeroImagePrompt };
