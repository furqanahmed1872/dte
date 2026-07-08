import { NotFoundError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import { PlatformName } from '../../bae/models/enums';
import type { PapArticleDetailDto } from '../models/article-publish.types';
import type { PublicBlogPostDetailDto, PublicBlogPostDto, PublicBlogTrackingDto } from '../models/blog-public.types';
import type { PublishImageMeta, WebsiteBlogPost } from '../models/blog-post.types';
import {
  articlePublishRepository,
  type ArticlePublishRepository,
} from '../repositories/article-publish.repository';
import { extractDraftImageMetadata } from '../../bae/utils/draft-image-metadata';
import { applyPublishImagesToPost } from '../utils/apply-publish-images';
import { syncBlogImageMetasForAsset } from '../../bae/services/blog-image-meta-sync.service';
import { parseBlogMarkdownToPost } from './blog-post.parser';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isWebsiteBlogPost(value: unknown): value is WebsiteBlogPost {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.slug === 'string' &&
    typeof record.title === 'string' &&
    typeof record.excerpt === 'string' &&
    Array.isArray(record.paragraphs) &&
    Array.isArray(record.sections)
  );
}

function blogPostFromReplay(replayMetadata: unknown): WebsiteBlogPost | null {
  if (!replayMetadata || typeof replayMetadata !== 'object') return null;
  const record = replayMetadata as {
    publishedPayload?: unknown;
    webhookRequest?: unknown;
  };
  const payload = record.publishedPayload ?? record.webhookRequest;
  return isWebsiteBlogPost(payload) ? payload : null;
}

export class BlogPublicService {
  constructor(private readonly repo: ArticlePublishRepository = articlePublishRepository) {}

  async listBlogs(): Promise<PublicBlogPostDto[]> {
    const rows = await this.repo.listArticles({ status: 'published' }, PlatformName.BLOG);
    const posts: PublicBlogPostDto[] = [];

    for (const row of rows) {
      const detail = await this.repo.findArticleById(row.id);
      if (!detail || detail.status !== 'PUBLISHED') continue;
      posts.push(await this.toPublicPost(detail));
    }

    return posts;
  }

  async getBlogByIdOrSlug(idOrSlug: string): Promise<PublicBlogPostDetailDto> {
    if (UUID_RE.test(idOrSlug)) {
      const detail = await this.repo.findArticleById(idOrSlug);
      if (detail && detail.status === 'PUBLISHED') {
        return {
          ...(await this.toPublicPost(detail)),
          markdown: detail.body,
        };
      }
    }

    const rows = await this.repo.listArticles({ status: 'published' }, PlatformName.BLOG);
    for (const row of rows) {
      const detail = await this.repo.findArticleById(row.id);
      if (!detail || detail.status !== 'PUBLISHED') continue;
      const post = await this.toPublicPost(detail);
      if (post.slug === idOrSlug) {
        return { ...post, markdown: detail.body };
      }
    }

    throw new NotFoundError(`Blog post ${idOrSlug} not found`);
  }

  private buildTracking(detail: PapArticleDetailDto): PublicBlogTrackingDto {
    return {
      trackingCode: detail.trackingCode,
      platformPackId: detail.platformPackId,
      contentAssetId: detail.contentAssetId,
      ctaText: detail.ctaText,
      destinationUrl: detail.destinationUrl,
    };
  }

  private async loadPublishImages(contentAssetId: string): Promise<{
    heroImageUrl: string | null;
    images: PublishImageMeta[];
    contentBody: string | null;
    versionNumber: number;
  }> {
    const asset = await prisma.contentAsset.findUnique({
      where: { id: contentAssetId },
      select: {
        heroImageUrl: true,
        contentBody: true,
        versionNumber: true,
      },
    });
    if (!asset) {
      return { heroImageUrl: null, images: [], contentBody: null, versionNumber: 1 };
    }

    const rows = await prisma.contentAssetImageMeta.findMany({
      where: {
        contentAssetId,
        versionNumber: asset.versionNumber,
      },
      orderBy: { sortOrder: 'asc' },
    });

    let images: PublishImageMeta[] = rows.map((row) => ({
      imageUrl: row.imageUrl,
      altText: row.altText,
      description: row.description ?? undefined,
      tags: row.tags ?? [],
      placementKey: row.placementKey ?? undefined,
      sectionHeading: row.sectionHeading ?? undefined,
      sortOrder: row.sortOrder,
    }));

    if (!images.length && asset.contentBody) {
      await syncBlogImageMetasForAsset(contentAssetId);
      const refreshed = await prisma.contentAssetImageMeta.findMany({
        where: { contentAssetId, versionNumber: asset.versionNumber },
        orderBy: { sortOrder: 'asc' },
      });
      images = refreshed.map((row) => ({
        imageUrl: row.imageUrl,
        altText: row.altText,
        description: row.description ?? undefined,
        tags: row.tags ?? [],
        placementKey: row.placementKey ?? undefined,
        sectionHeading: row.sectionHeading ?? undefined,
        sortOrder: row.sortOrder,
      }));
    }

    if (!images.length && asset.contentBody) {
      images = extractDraftImageMetadata(asset.contentBody).map((img) => ({
        imageUrl: img.imageUrl,
        altText: img.altText,
        description: img.description,
        tags: img.tags,
        placementKey: img.placementKey,
        sectionHeading: img.sectionHeading,
        sortOrder: img.sortOrder,
      }));
    }

    return {
      heroImageUrl: asset.heroImageUrl,
      images,
      contentBody: asset.contentBody,
      versionNumber: asset.versionNumber,
    };
  }

  private async toPublicPost(detail: PapArticleDetailDto): Promise<PublicBlogPostDto> {
    const publishedAt = detail.publishedAt
      ? new Date(detail.publishedAt)
      : new Date(detail.ingestedAt);

    const pack = await this.repo.loadPackWithTopic(detail.platformPackId);
    const replayPost = blogPostFromReplay(pack?.publicationRecords[0]?.replayMetadata);
    const assetContext = await this.loadPublishImages(detail.contentAssetId);

    const blog = applyPublishImagesToPost(
      replayPost ??
        parseBlogMarkdownToPost(assetContext.contentBody ?? detail.body, {
          title: detail.title,
          seoCluster: detail.seoCluster,
          publishedAt,
        }),
      {
        heroImageUrl: assetContext.heroImageUrl,
        images: assetContext.images,
      },
    );

    return {
      id: detail.id,
      ...blog,
      publishedAt: detail.publishedAt,
      platformUrl: detail.platformUrl,
      tracking: this.buildTracking(detail),
    };
  }
}

export const blogPublicService = new BlogPublicService();
