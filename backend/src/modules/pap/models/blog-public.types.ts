import type { WebsiteBlogPost } from './blog-post.types';

/** Attribution fields for peachstatecpa.com beacon (API base URL comes from website env). */
export type PublicBlogTrackingDto = {
  trackingCode: string | null;
  platformPackId: string;
  contentAssetId: string;
  ctaText: string;
  destinationUrl: string;
};

/** Public blog payload for Peach State website (`lib/data/blog.ts` shape + ids). */
export type PublicBlogPostDto = WebsiteBlogPost & {
  id: string;
  publishedAt: string | null;
  platformUrl: string | null;
  tracking: PublicBlogTrackingDto;
};

export type PublicBlogPostDetailDto = PublicBlogPostDto & {
  /** Original BAE markdown body (sources stripped) for archival / debugging. */
  markdown: string;
};
