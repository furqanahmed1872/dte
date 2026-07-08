import type { PapArticleDetailDto } from '../models/article-publish.types';
import type { PublishedArticlePayload, PublishImageMeta } from '../models/blog-post.types';
import { buildPublishedBlogPayload } from './blog-post.builder';
import { parseWebinarMarkdownToPost } from './webinar-post.parser';

export type ArticlePublishPayloadOptions = {
  heroImageUrl?: string | null;
  images?: PublishImageMeta[];
  markdown?: string;
};

export function buildWebinarPublishedPayload(
  article: PapArticleDetailDto,
  options?: ArticlePublishPayloadOptions,
): PublishedArticlePayload {
  return parseWebinarMarkdownToPost(article.body, {
    title: article.title,
    seoCluster: article.seoCluster,
    heroImageUrl: options?.heroImageUrl ?? null,
  }) as unknown as PublishedArticlePayload;
}

export function buildArticlePublishedPayload(
  article: PapArticleDetailDto,
  publishedAt: Date,
  options?: ArticlePublishPayloadOptions,
): PublishedArticlePayload {
  if (article.platform === 'WEBINAR') {
    return buildWebinarPublishedPayload(article, options);
  }
  return buildPublishedBlogPayload(article, publishedAt, {
    images: options?.images,
    heroImageUrl: options?.heroImageUrl,
    markdown: options?.markdown,
  });
}

export { buildPublishContext } from './blog-post.builder';
