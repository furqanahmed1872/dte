import { env } from '../../../config/env';
import { prisma } from '../../../lib/prisma';
import { ConflictError, NotFoundError, ValidationError } from '../../../errors/app-error';
import {
  ContentLifecycleState,
  PermissionLevel,
  PlatformName,
  PublishStatus,
  ScheduleStatus,
  TransitionActorType,
} from '../../bae/models/enums';
import { contentLifecycleService } from '../../bae/services/content-lifecycle.service';
import type { ArticleListQuery } from '../models/article-publish.schema';
import type { PublishArticleResultDto } from '../models/article-publish.types';
import type { PublishImageMeta } from '../models/blog-post.types';
import {
  articlePublishRepository,
  type ArticlePublishRepository,
} from '../repositories/article-publish.repository';
import { extractDraftImageMetadata } from '../../bae/utils/draft-image-metadata';
import {
  buildArticlePublishedPayload,
  buildPublishContext,
} from '../services/article-publish-payload';

export type PublishActor = {
  userId: string;
  permissionLevel: PermissionLevel;
};

export type PublishArticleOptions = {
  schedulerReference?: string;
};

function canonicalPlatformUrl(platform: string, slug: string): string {
  const base = env.WEBSITE_URL.replace(/\/$/, '');
  const path = platform === PlatformName.WEBINAR ? 'webinars' : 'blog';
  return `${base}/${path}/${slug}`;
}

export class ArticlePublishService {
  constructor(private readonly repo: ArticlePublishRepository = articlePublishRepository) {}

  listArticles(query: ArticleListQuery) {
    return this.repo.listArticles(query);
  }

  getArticle(id: string) {
    return this.repo.findArticleById(id);
  }

  async publishArticle(
    id: string,
    actor: PublishActor,
    options: PublishArticleOptions = {},
  ): Promise<PublishArticleResultDto> {
    const article = await this.repo.findArticleById(id);
    if (!article) throw new NotFoundError(`Article ${id} not found`);

    const ingest = await this.repo.findIngestForPublish(id);
    if (!ingest) throw new NotFoundError(`Article ${id} not found`);

    if (ingest.ingestStatus === 'PUBLISHED') {
      throw new ConflictError('This article was already published');
    }
    if (ingest.ingestStatus !== 'PENDING') {
      throw new ValidationError(`Cannot publish article with ingest status ${ingest.ingestStatus}`);
    }

    const pack = await this.repo.loadPackWithTopic(ingest.platformPackId);
    if (!pack) throw new NotFoundError(`Platform pack ${ingest.platformPackId} not found`);
    if (pack.publishStatus === PublishStatus.PUBLISHED) {
      throw new ConflictError('Platform pack is already published');
    }

    const publishedAt = new Date();
    const asset = await prisma.contentAsset.findUnique({
      where: { id: article.contentAssetId },
      select: {
        versionNumber: true,
        heroImageUrl: true,
        contentBody: true,
      },
    });
    const imageRows =
      asset
        ? await prisma.contentAssetImageMeta.findMany({
            where: {
              contentAssetId: article.contentAssetId,
              versionNumber: asset.versionNumber,
            },
            orderBy: { sortOrder: 'asc' },
          })
        : [];
    let images: PublishImageMeta[] = imageRows.map((row) => ({
      imageUrl: row.imageUrl,
      altText: row.altText,
      description: row.description ?? undefined,
      tags: row.tags ?? [],
      placementKey: row.placementKey ?? undefined,
      sectionHeading: row.sectionHeading ?? undefined,
      sortOrder: row.sortOrder,
    }));

    if (!images.length && asset?.contentBody) {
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

    const publishedPayload = buildArticlePublishedPayload(article, publishedAt, {
      images,
      heroImageUrl: asset?.heroImageUrl ?? pack.contentAsset.heroImageUrl,
      markdown: asset?.contentBody ?? article.body,
    });
    const publishContext = buildPublishContext(article);
    const platformPostUrl = canonicalPlatformUrl(article.platform, publishedPayload.slug);

    try {
      const publication = await prisma.$transaction(async (tx) => {
        await tx.pendingPublishContent.update({
          where: { id: ingest.id },
          data: { ingestStatus: 'PUBLISHED' },
        });

        const record = await tx.publicationRecord.create({
          data: {
            platformPackId: pack.id,
            platformName: pack.platformName,
            publishStatus: PublishStatus.PUBLISHED,
            publishedAt,
            platformPostUrl,
            schedulerReference: options.schedulerReference ?? undefined,
            approvalId: ingest.approvalId ?? undefined,
            evidencePacketId: ingest.evidencePacketId ?? undefined,
            replayMetadata: {
              pap: publishContext,
              publishedPayload,
              slug: publishedPayload.slug,
            },
          },
        });

        await tx.platformPack.update({
          where: { id: pack.id },
          data: {
            publishStatus: PublishStatus.PUBLISHED,
            publishedAt,
            platformUrl: platformPostUrl,
            schedulerLastError: null,
            scheduleStatus: ScheduleStatus.UNSCHEDULED,
          },
        });

        return record;
      });

      await this.syncTopicLifecycle(pack.contentAsset.topicId, pack.contentAsset.topic.status, actor);

      return {
        articleId: ingest.id,
        publicationRecordId: publication.id,
        platformPostUrl,
        publishStatus: PublishStatus.PUBLISHED,
      };
    } catch (err) {
      await prisma.errorEventLog.create({
        data: {
          relatedEntityType: 'PENDING_PUBLISH_CONTENT',
          relatedEntityId: ingest.id,
          errorType: 'PAP_PUBLISH_FAILED',
          errorMessage: err instanceof Error ? err.message : 'Unknown publish error',
          recoveryStatus: 'OPEN',
          failureClassification: 'PUBLISH_HANDOFF',
        },
      });

      await prisma.platformPack.update({
        where: { id: pack.id },
        data: { publishStatus: PublishStatus.FAILED },
      });

      throw err;
    }
  }

  private async syncTopicLifecycle(
    topicId: string,
    currentStatus: string,
    actor: PublishActor,
  ): Promise<void> {
    const lifecycleActor =
      actor.userId === 'system'
        ? {
            type: TransitionActorType.SYSTEM,
            agent: 'publish-scheduler',
          }
        : {
            type: TransitionActorType.USER,
            userId: actor.userId,
            permissionLevel: actor.permissionLevel,
          };

    try {
      if (currentStatus === ContentLifecycleState.APPROVED) {
        await contentLifecycleService.transition({
          topicId,
          toState: ContentLifecycleState.SCHEDULED,
          actor: lifecycleActor,
          reason: 'Article published to website',
        });
        await contentLifecycleService.transition({
          topicId,
          toState: ContentLifecycleState.PUBLISHED,
          actor: lifecycleActor,
          reason: 'Article published to website',
        });
        return;
      }

      if (currentStatus === ContentLifecycleState.SCHEDULED) {
        await contentLifecycleService.transition({
          topicId,
          toState: ContentLifecycleState.PUBLISHED,
          actor: lifecycleActor,
          reason: 'Article published to website',
        });
      }
    } catch {
      // Lifecycle may already be past publish; local publication state is still authoritative.
    }
  }
}

export const articlePublishService = new ArticlePublishService();
