/** True when URL is not a persisted S3/CDN blog image (LLM placeholder or site default). */
const PLACEHOLDER_IMAGE_RE =
  /blog-placeholder\.jpg|cdn\.example\.com|\/assets\/images\/blogs\/blog-placeholder/i;

export function isPlaceholderBlogImageUrl(url: string | null | undefined): boolean {
  if (!url?.trim()) return true;
  return PLACEHOLDER_IMAGE_RE.test(url.trim());
}

export function isPersistedBlogImageUrl(url: string | null | undefined): boolean {
  return !isPlaceholderBlogImageUrl(url);
}

/** Extract S3 object key from a persisted blog image URL (hero or body). */
export function extractBlogImageS3KeyFromUrl(
  imageUrl: string,
  contentAssetId: string,
): string | null {
  const marker = `/bae/blog-images/${contentAssetId}/`;
  const idx = imageUrl.indexOf(marker);
  if (idx < 0) return null;
  const suffix = imageUrl.slice(idx + marker.length).split('?')[0] ?? '';
  if (!/^v\d+(\/body-\d+|\/banner)?\.jpg$/i.test(suffix)) return null;
  return `bae/blog-images/${contentAssetId}/${suffix}`;
}
