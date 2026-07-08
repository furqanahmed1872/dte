export type PapArticleStatus = 'PENDING' | 'PUBLISHED' | 'FAILED';

export type PapArticleRowDto = {
  id: string;
  platformPackId: string;
  platform: 'BLOG' | 'WEBINAR';
  title: string;
  status: PapArticleStatus;
  seoCluster: string | null;
  ingestedAt: string;
  publishedAt: string | null;
  platformUrl: string | null;
  scheduledAt: string | null;
  sourceLabel: string;
};

export type PapArticleDetailDto = PapArticleRowDto & {
  body: string;
  ctaText: string;
  destinationUrl: string;
  trackingCode: string | null;
  approvalId: string | null;
  contentAssetId: string;
};

export type PublishArticleResultDto = {
  articleId: string;
  publicationRecordId: string;
  platformPostUrl: string;
  publishStatus: string;
};

export type { PublishedArticlePayload, WebsiteBlogPost } from './blog-post.types';
