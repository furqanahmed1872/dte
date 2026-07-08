import type { WebsiteWebinar } from './webinar-post.types';
import type { PublicBlogTrackingDto } from './blog-public.types';

/** Public webinar payload for Peach State website (`lib/content/webinars.ts` shape + ids). */
export type PublicWebinarDto = WebsiteWebinar & {
  id: string;
  publishedAt: string | null;
  platformUrl: string | null;
  tracking: PublicBlogTrackingDto;
};

export type PublicWebinarDetailDto = PublicWebinarDto & {
  /** Original BAE markdown body for archival / debugging. */
  markdown: string;
};
