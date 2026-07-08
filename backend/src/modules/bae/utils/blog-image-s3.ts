import { getObjectStream } from '../../../lib/s3-client';
import { extractBlogImageS3KeyFromUrl, isPlaceholderBlogImageUrl } from './image-url';

export async function blogImageObjectExists(key: string): Promise<boolean> {
  try {
    await getObjectStream(key);
    return true;
  } catch {
    return false;
  }
}

/** Normalize any persisted blog image URL to the S3 key for the asset's current version. */
export function rewriteBlogImageS3KeyVersion(
  key: string,
  contentAssetId: string,
  versionNumber: number,
): string {
  const prefix = `bae/blog-images/${contentAssetId}/`;
  if (!key.startsWith(prefix)) return key;
  const suffix = key.slice(prefix.length);
  const rewritten = suffix
    .replace(/^v\d+\//, `v${versionNumber}/`)
    .replace(/^v\d+\.jpg$/i, `v${versionNumber}.jpg`);
  return `${prefix}${rewritten}`;
}

export function resolveBlogImageS3Key(params: {
  imageUrl: string | null | undefined;
  contentAssetId: string;
  versionNumber: number;
  fallbackKey: string;
}): string {
  const extracted = params.imageUrl
    ? extractBlogImageS3KeyFromUrl(params.imageUrl, params.contentAssetId)
    : null;
  const key = extracted ?? params.fallbackKey;
  return rewriteBlogImageS3KeyVersion(key, params.contentAssetId, params.versionNumber);
}

export async function isBlogImageStoredOnS3(params: {
  imageUrl: string | null | undefined;
  contentAssetId: string;
  versionNumber: number;
  fallbackKey: string;
}): Promise<boolean> {
  const key = resolveBlogImageS3Key(params);
  return blogImageObjectExists(key);
}

/** True when DB has no usable URL or the object is missing from S3 for this version. */
export function isMissingBlogImageUrl(imageUrl: string | null | undefined): boolean {
  return isPlaceholderBlogImageUrl(imageUrl);
}

export async function needsBlogImageGeneration(params: {
  imageUrl: string | null | undefined;
  contentAssetId: string;
  versionNumber: number;
  fallbackKey: string;
}): Promise<boolean> {
  if (isMissingBlogImageUrl(params.imageUrl)) return true;
  return !(await isBlogImageStoredOnS3(params));
}
