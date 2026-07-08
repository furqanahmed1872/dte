import { Readable } from 'node:stream';
import { NotFoundError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import { getObjectStream } from '../../../lib/s3-client';
import { resolveBlogImageS3Key } from '../utils/blog-image-s3';
import { isHeroPlacement } from '../utils/blog-image-specs';
import { extractBlogImageS3KeyFromUrl, isPlaceholderBlogImageUrl } from '../utils/image-url';

const MAX_HERO_BYTES = 6 * 1024 * 1024;

export type ContentHeroImageDataDto = {
  dataUrl: string | null;
  mimeType: string | null;
};

async function readableToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
  }
  return Buffer.concat(chunks);
}

function toDataUrl(buffer: Buffer, mimeType: string): string {
  return `data:${mimeType};base64,${buffer.toString('base64')}`;
}

function readFrontmatterImage(contentBody: string): string | null {
  const fm = contentBody.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  const line = fm.split('\n').find((row) => row.trim().toLowerCase().startsWith('image:'));
  if (!line) return null;
  const value = line.slice(line.indexOf(':') + 1).trim();
  return value || null;
}

function resolveHeroImageUrl(asset: {
  heroImageUrl: string | null;
  contentBody: string | null;
  versionNumber: number;
  imageMetas: Array<{ imageUrl: string; placementKey: string | null; versionNumber: number }>;
}): string | null {
  const candidates: string[] = [];

  if (asset.heroImageUrl?.trim()) {
    candidates.push(asset.heroImageUrl.trim());
  }

  for (const meta of asset.imageMetas) {
    if (meta.versionNumber !== asset.versionNumber) continue;
    if (!isHeroPlacement(meta.placementKey)) continue;
    if (meta.imageUrl?.trim()) candidates.push(meta.imageUrl.trim());
  }

  const frontmatterImage = asset.contentBody ? readFrontmatterImage(asset.contentBody) : null;
  if (frontmatterImage?.trim()) {
    candidates.push(frontmatterImage.trim());
  }

  for (const url of candidates) {
    if (!isPlaceholderBlogImageUrl(url)) return url;
  }

  return null;
}

async function loadFromS3Key(key: string): Promise<ContentHeroImageDataDto | null> {
  try {
    const { stream, contentType } = await getObjectStream(key);
    const buffer = await readableToBuffer(stream);
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_HERO_BYTES) return null;
    const mimeType = contentType || 'image/jpeg';
    return { dataUrl: toDataUrl(buffer, mimeType), mimeType };
  } catch {
    return null;
  }
}

async function loadFromHttpUrl(url: string): Promise<ContentHeroImageDataDto | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const mimeType = response.headers.get('content-type')?.split(';')[0]?.trim() || 'image/jpeg';
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_HERO_BYTES) return null;
    return { dataUrl: toDataUrl(buffer, mimeType), mimeType };
  } catch {
    return null;
  }
}

async function loadHeroUrl(
  heroImageUrl: string,
  contentAssetId: string,
  versionNumber: number,
): Promise<ContentHeroImageDataDto | null> {
  const s3Key =
    extractBlogImageS3KeyFromUrl(heroImageUrl, contentAssetId) ??
    resolveBlogImageS3Key({
      imageUrl: heroImageUrl,
      contentAssetId,
      versionNumber,
      fallbackKey: `bae/blog-images/${contentAssetId}/v${versionNumber}.jpg`,
    });

  const fromS3 = await loadFromS3Key(s3Key);
  if (fromS3?.dataUrl) return fromS3;

  if (heroImageUrl.startsWith('http://') || heroImageUrl.startsWith('https://')) {
    return loadFromHttpUrl(heroImageUrl);
  }

  return null;
}

/** Load webinar/blog hero image as a data URL for authenticated dashboard export (bypasses browser CORS). */
export async function getContentHeroImageData(contentAssetId: string): Promise<ContentHeroImageDataDto> {
  const asset = await prisma.contentAsset.findUnique({
    where: { id: contentAssetId },
    select: {
      id: true,
      heroImageUrl: true,
      versionNumber: true,
      contentBody: true,
      imageMetas: {
        select: {
          imageUrl: true,
          placementKey: true,
          versionNumber: true,
        },
      },
    },
  });

  if (!asset) {
    throw new NotFoundError('Content asset not found');
  }

  const heroImageUrl = resolveHeroImageUrl(asset);
  if (!heroImageUrl) {
    return { dataUrl: null, mimeType: null };
  }

  const loaded = await loadHeroUrl(heroImageUrl, asset.id, asset.versionNumber);
  return loaded ?? { dataUrl: null, mimeType: null };
}
