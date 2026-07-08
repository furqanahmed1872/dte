/** Matches Website `lib/data/blog.ts` — see docs/pap-blog-publish-requirements.md */

export type BlogPostSectionImage = {
  url: string;
  alt: string;
  description?: string;
  tags?: string[];
  /** Body image index for section matching in publish payload. */
  sortOrder?: number;
};

export type BlogPostSection = {
  heading?: string;
  paragraphs?: string[];
  list?: string[];
  quote?: { text: string; author: string };
  highlights?: { title: string; text: string }[];
  image?: BlogPostSectionImage;
};

export type PublishImageMeta = {
  imageUrl: string;
  altText: string;
  description?: string;
  tags: string[];
  placementKey?: string;
  sectionHeading?: string;
  sortOrder: number;
};

export type PublishContentEnvelope = {
  version: 1;
  markdown: string;
  images: PublishImageMeta[];
};

export type WebsiteBlogPost = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  date: string;
  author: string;
  authorThumb: string;
  authorImage: string;
  authorBio: string;
  image: string;
  /** Wide detail-page banner — separate from list/card hero thumbnail. */
  bannerImage?: string;
  readTime: string;
  tags: string[];
  intro: string;
  paragraphs: string[];
  sections: BlogPostSection[];
};

export type PapPublishContext = {
  ingestId: string;
  platformPackId: string;
  contentAssetId: string;
  approvalId: string | null;
  seoCluster: string | null;
  ctaText: string;
  destinationUrl: string;
  trackingCode: string | null;
};

/** Stored public post snapshot at publish time (served via GET /pap/blogs). */
export type PublishedArticlePayload = WebsiteBlogPost & {
  contentJsonString: string;
};
