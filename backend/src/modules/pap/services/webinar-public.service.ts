import { NotFoundError } from '../../../errors/app-error';
import { PlatformName } from '../../bae/models/enums';
import type { PapArticleDetailDto } from '../models/article-publish.types';
import type { PublicBlogTrackingDto } from '../models/blog-public.types';
import type { WebsiteWebinar } from '../models/webinar-post.types';
import type { PublicWebinarDetailDto, PublicWebinarDto } from '../models/webinar-public.types';
import {
  articlePublishRepository,
  type ArticlePublishRepository,
} from '../repositories/article-publish.repository';
import { parseWebinarMarkdownToPost } from './webinar-post.parser';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parsePublishedWebinar(
  detail: PapArticleDetailDto,
  pack: Awaited<ReturnType<ArticlePublishRepository['loadPackWithTopic']>>,
): WebsiteWebinar {
  return parseWebinarMarkdownToPost(detail.body, {
    title: detail.title,
    seoCluster: detail.seoCluster,
    heroImageUrl: pack?.contentAsset?.heroImageUrl ?? null,
  });
}

export class WebinarPublicService {
  constructor(private readonly repo: ArticlePublishRepository = articlePublishRepository) {}

  async listWebinars(): Promise<PublicWebinarDto[]> {
    const rows = await this.repo.listArticles({ status: 'published' }, PlatformName.WEBINAR);
    const webinars: PublicWebinarDto[] = [];

    for (const row of rows) {
      const detail = await this.repo.findArticleById(row.id);
      if (!detail || detail.status !== 'PUBLISHED') continue;
      webinars.push(await this.toPublicWebinar(detail));
    }

    return webinars;
  }

  async getWebinarByIdOrSlug(idOrSlug: string): Promise<PublicWebinarDetailDto> {
    if (UUID_RE.test(idOrSlug)) {
      const detail = await this.repo.findArticleById(idOrSlug);
      if (detail && detail.status === 'PUBLISHED' && detail.platform === PlatformName.WEBINAR) {
        return {
          ...(await this.toPublicWebinar(detail)),
          markdown: detail.body,
        };
      }
    }

    const rows = await this.repo.listArticles({ status: 'published' }, PlatformName.WEBINAR);
    for (const row of rows) {
      const detail = await this.repo.findArticleById(row.id);
      if (!detail || detail.status !== 'PUBLISHED') continue;
      const webinar = await this.toPublicWebinar(detail);
      if (webinar.slug === idOrSlug) {
        return { ...webinar, markdown: detail.body };
      }
    }

    throw new NotFoundError(`Webinar ${idOrSlug} not found`);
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

  private async toPublicWebinar(detail: PapArticleDetailDto): Promise<PublicWebinarDto> {
    const pack = await this.repo.loadPackWithTopic(detail.platformPackId);
    const webinar = parsePublishedWebinar(detail, pack);

    return {
      id: detail.id,
      ...webinar,
      publishedAt: detail.publishedAt,
      platformUrl: detail.platformUrl,
      tracking: this.buildTracking(detail),
    };
  }
}

export const webinarPublicService = new WebinarPublicService();
