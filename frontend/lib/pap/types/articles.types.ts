export type PapArticleStatus = "PENDING" | "PUBLISHED" | "FAILED";

export type PapArticleRow = {
  id: string;
  platformPackId: string;
  platform: "BLOG" | "WEBINAR";
  title: string;
  status: PapArticleStatus;
  seoCluster: string | null;
  ingestedAt: string;
  publishedAt: string | null;
  platformUrl: string | null;
  scheduledAt: string | null;
  sourceLabel: string;
};

export type PapArticleDetail = PapArticleRow & {
  body: string;
  ctaText: string;
  destinationUrl: string;
  trackingCode: string | null;
  approvalId: string | null;
  contentAssetId: string;
};

export type PublishArticleResult = {
  articleId: string;
  publicationRecordId: string;
  platformPostUrl: string;
  publishStatus: string;
};

export type PapArticleListResponse = {
  success: boolean;
  data: PapArticleRow[];
};

export type PapArticleDetailResponse = {
  success: boolean;
  data: PapArticleDetail;
};

export type PublishArticleResponse = {
  success: boolean;
  data: PublishArticleResult;
};

export type PapArticleFilter = "all" | "pending" | "published" | "failed";
