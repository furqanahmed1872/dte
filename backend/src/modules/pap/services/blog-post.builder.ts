import type { PapArticleDetailDto } from '../models/article-publish.types';
import type { PapPublishContext, PublishedArticlePayload, PublishImageMeta } from '../models/blog-post.types';
import { applyPublishImagesToPost } from '../utils/apply-publish-images';
import { buildPublishContentEnvelope, parseBlogMarkdownToPost } from './blog-post.parser';

export { slugifyTitle } from './blog-post.parser';

export type BuildPublishedPayloadOptions = {
  images?: PublishImageMeta[];
  heroImageUrl?: string | null;
  markdown?: string;
};

export function buildPublishedBlogPayload(
  article: PapArticleDetailDto,
  publishedAt: Date,
  options: BuildPublishedPayloadOptions = {},
): PublishedArticlePayload {
  const images = options.images ?? [];
  const markdown = options.markdown ?? article.body;
  const post = applyPublishImagesToPost(
    parseBlogMarkdownToPost(markdown, {
      title: article.title,
      excerpt: null,
      seoCluster: article.seoCluster,
      publishedAt,
      tags: article.seoCluster ? [article.seoCluster.replace(/-/g, ' ')] : undefined,
    }),
    { heroImageUrl: options.heroImageUrl, images },
  );
  const content = buildPublishContentEnvelope(markdown, images);
  return {
    ...post,
    contentJsonString: JSON.stringify(content),
  };
}

export function buildPublishContext(article: PapArticleDetailDto): PapPublishContext {
  return {
    ingestId: article.id,
    platformPackId: article.platformPackId,
    contentAssetId: article.contentAssetId,
    approvalId: article.approvalId,
    seoCluster: article.seoCluster,
    ctaText: article.ctaText,
    destinationUrl: article.destinationUrl,
    trackingCode: article.trackingCode,
  };
}
