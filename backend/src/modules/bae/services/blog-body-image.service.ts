import { prisma } from '../../../lib/prisma';
import { uploadObject } from '../../../lib/s3-client';
import { isImageGenConfigured } from '../../../config/env';
import { ensureBlogImageMetasForGeneration } from '../services/blog-image-meta-sync.service';
import { isPlaceholderBlogImageUrl } from '../utils/image-url';
import { needsBlogImageGeneration } from '../utils/blog-image-s3';
import { BLOG_IMAGE_SPECS, isBodyPlacement } from '../utils/blog-image-specs';
import { buildBodyImagePrompt } from '../utils/build-body-image-prompt';
import { generateImageFromPrompt } from './openrouter-image.client';

export type GenerateBodyImagesInput = {
  contentAssetId: string;
};

export type GenerateBodyImagesResult = {
  generated: number;
  warnings: string[];
};

function buildBodyImageS3Key(contentAssetId: string, versionNumber: number, sortOrder: number): string {
  return `bae/blog-images/${contentAssetId}/v${versionNumber}/body-${sortOrder}.jpg`;
}

async function ensureImageMetaRows(
  contentAssetId: string,
  _versionNumber: number,
  _contentBody: string | null,
): Promise<void> {
  await ensureBlogImageMetasForGeneration(contentAssetId);
}

export async function generateAndPersistBodyImages(
  input: GenerateBodyImagesInput,
): Promise<GenerateBodyImagesResult> {
  const warnings: string[] = [];

  const asset = await prisma.contentAsset.findUnique({
    where: { id: input.contentAssetId },
    select: { id: true, versionNumber: true, contentBody: true },
  });
  if (!asset) {
    return { generated: 0, warnings: ['Content asset not found for body image generation'] };
  }

  await ensureImageMetaRows(asset.id, asset.versionNumber, asset.contentBody);

  const rows = await prisma.contentAssetImageMeta.findMany({
    where: {
      contentAssetId: asset.id,
      versionNumber: asset.versionNumber,
    },
    orderBy: { sortOrder: 'asc' },
  });

  const bodyRows = rows.filter((row) => isBodyPlacement(row.placementKey));
  if (!bodyRows.length) {
    return {
      generated: 0,
      warnings: ['No body image metadata rows found for this draft version'],
    };
  }

  if (!isImageGenConfigured()) {
    return {
      generated: 0,
      warnings: ['Body image generation skipped — OpenRouter or S3 is not configured'],
    };
  }

  let generated = 0;

  for (const row of bodyRows) {
    const fallbackKey = buildBodyImageS3Key(asset.id, asset.versionNumber, row.sortOrder);
    const bodyNeedsGeneration = await needsBlogImageGeneration({
      imageUrl: row.imageUrl,
      contentAssetId: asset.id,
      versionNumber: asset.versionNumber,
      fallbackKey,
    });
    if (!bodyNeedsGeneration) {
      continue;
    }

    try {
      const prompt = buildBodyImagePrompt(row);
      const spec = BLOG_IMAGE_SPECS.body;
      const { buffer, contentType } = await generateImageFromPrompt(prompt, {
        aspectRatio: spec.aspectRatio,
        imageSize: spec.imageSize,
        appTitle: 'AEL BAE Body Images',
      });
      const key = buildBodyImageS3Key(asset.id, asset.versionNumber, row.sortOrder);
      const imageUrl = await uploadObject(key, buffer, contentType || 'image/jpeg');

      await prisma.contentAssetImageMeta.update({
        where: { id: row.id },
        data: { imageUrl },
      });
      generated += 1;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Body image generation failed';
      warnings.push(`Body image ${row.sortOrder + 1} failed: ${message}`);
    }
  }

  if (generated === 0 && bodyRows.every((row) => isPlaceholderBlogImageUrl(row.imageUrl))) {
    warnings.push('Body images were not generated — check OpenRouter image model and S3 configuration');
  }

  return { generated, warnings };
}

export { buildBodyImageS3Key };
