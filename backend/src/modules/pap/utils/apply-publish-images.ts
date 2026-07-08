import type { BlogPostSection, PublishImageMeta, WebsiteBlogPost } from '../models/blog-post.types';

const PLACEHOLDER_IMAGE_RE =
  /blog-placeholder\.jpg|cdn\.example\.com|\/assets\/images\/blogs\/blog-placeholder/i;

export function isPlaceholderPublishImage(url: string | null | undefined): boolean {
  if (!url?.trim()) return true;
  return PLACEHOLDER_IMAGE_RE.test(url.trim());
}

function resolveHeroImageUrl(
  heroImageUrl: string | null | undefined,
  images: PublishImageMeta[],
): string | undefined {
  const fromColumn = heroImageUrl?.trim();
  if (fromColumn && !isPlaceholderPublishImage(fromColumn)) return fromColumn;

  const fromMeta = images.find((img) => img.placementKey?.toLowerCase() === 'hero')?.imageUrl;
  if (fromMeta && !isPlaceholderPublishImage(fromMeta)) return fromMeta;

  return fromColumn || fromMeta || undefined;
}

function resolveBannerImageUrl(images: PublishImageMeta[]): string | undefined {
  const fromMeta = images.find((img) => img.placementKey?.toLowerCase() === 'banner')?.imageUrl;
  if (fromMeta && !isPlaceholderPublishImage(fromMeta)) return fromMeta;
  return undefined;
}

function matchBodyImage(
  sectionHeading: string,
  images: PublishImageMeta[],
): PublishImageMeta | undefined {
  const normalized = sectionHeading.toLowerCase();
  return images.find((img) => {
    const placement = img.placementKey?.toLowerCase() ?? '';
    if (placement === 'hero' || placement === 'banner') return false;
    if (img.sectionHeading?.toLowerCase() === normalized) return true;
    return placement.includes(normalized);
  });
}

function attachSectionImages(
  sections: BlogPostSection[],
  images: PublishImageMeta[],
): BlogPostSection[] {
  const bodyImages = images.filter((img) => {
    const placement = img.placementKey?.toLowerCase() ?? '';
    return placement !== 'hero' && placement !== 'banner';
  });
  if (!bodyImages.length) return sections;

  return sections.map((section) => {
    if (!section.heading || section.image) return section;
    const match = matchBodyImage(section.heading, bodyImages);
    if (!match || isPlaceholderPublishImage(match.imageUrl)) return section;
    return {
      ...section,
      image: {
        url: match.imageUrl,
        alt: match.altText,
        description: match.description,
        tags: match.tags,
        sortOrder: match.sortOrder,
      },
    };
  });
}

export function applyPublishImagesToPost(
  post: WebsiteBlogPost,
  options: {
    heroImageUrl?: string | null;
    images?: PublishImageMeta[];
  },
): WebsiteBlogPost {
  const images = options.images ?? [];
  const heroUrl = resolveHeroImageUrl(options.heroImageUrl, images);
  const bannerUrl = resolveBannerImageUrl(images);

  const mergedTags = [...post.tags];
  for (const img of images) {
    for (const tag of img.tags ?? []) {
      if (tag && !mergedTags.includes(tag)) mergedTags.push(tag);
    }
  }

  return {
    ...post,
    image: heroUrl && (!post.image || isPlaceholderPublishImage(post.image)) ? heroUrl : post.image,
    bannerImage: bannerUrl,
    tags: mergedTags,
    sections: attachSectionImages(post.sections, images),
  };
}
