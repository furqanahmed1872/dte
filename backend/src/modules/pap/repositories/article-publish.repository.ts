import { prisma } from '../../../lib/prisma';
import { PlatformName, PublishStatus } from '../../bae/models/enums';
import type { PapArticleDetailDto, PapArticleRowDto, PapArticleStatus } from '../models/article-publish.types';
import type { ArticleListQuery } from '../models/article-publish.schema';

export type ArticlePlatformFilter = 'BLOG' | 'WEBINAR';

/** Phase 1 — website blog + webinar ingests from BAE (no social). */
const PAP_CONTENT_PLATFORMS = [PlatformName.BLOG, PlatformName.WEBINAR] as const;

type PackContext = {
  publishStatus: string;
  seoCluster: string | null;
  scheduledAt: Date | null;
  publication: {
    platformPostUrl: string | null;
    publishedAt: Date | null;
    replayMetadata: unknown;
  } | null;
};

function resolveArticleStatus(
  ingestStatus: string,
  pack: PackContext | undefined,
): PapArticleStatus {
  if (pack?.publishStatus === PublishStatus.FAILED && ingestStatus === 'PENDING') {
    return 'FAILED';
  }
  if (ingestStatus === 'PUBLISHED' && pack?.publication) {
    return 'PUBLISHED';
  }
  return 'PENDING';
}

function toRowDto(
  ingest: {
    id: string;
    platformPackId: string;
    platformName: string;
    title: string;
    ingestStatus: string;
    ingestedAt: Date;
  },
  pack: PackContext | undefined,
): PapArticleRowDto {
  const status = resolveArticleStatus(ingest.ingestStatus, pack);
  const publication = pack?.publication ?? null;

  return {
    id: ingest.id,
    platformPackId: ingest.platformPackId,
    platform: ingest.platformName as PapArticleRowDto['platform'],
    title: ingest.title,
    status,
    seoCluster: pack?.seoCluster ?? null,
    ingestedAt: ingest.ingestedAt.toISOString(),
    publishedAt: publication?.publishedAt?.toISOString() ?? null,
    platformUrl: publication?.platformPostUrl ?? null,
    scheduledAt:
      pack?.publishStatus === PublishStatus.PUBLISHED
        ? null
        : (pack?.scheduledAt?.toISOString() ?? null),
    sourceLabel: 'BAE',
  };
}

export class ArticlePublishRepository {
  async listArticles(
    query: ArticleListQuery,
    platform?: ArticlePlatformFilter,
  ): Promise<PapArticleRowDto[]> {
    const ingests = await prisma.pendingPublishContent.findMany({
      where: {
        platformName: platform ?? { in: [...PAP_CONTENT_PLATFORMS] },
      },
      orderBy: { ingestedAt: 'desc' },
    });

    const packMap = await this.loadPackContext(ingests.map((row) => row.platformPackId));
    const rows = ingests.map((ingest) => toRowDto(ingest, packMap.get(ingest.platformPackId)));

    if (query.status === 'all') return rows;
    return rows.filter((row) => row.status === query.status.toUpperCase());
  }

  async findArticleById(id: string): Promise<PapArticleDetailDto | null> {
    const ingest = await prisma.pendingPublishContent.findFirst({
      where: { id, platformName: { in: [...PAP_CONTENT_PLATFORMS] } },
    });
    if (!ingest) return null;

    const packMap = await this.loadPackContext([ingest.platformPackId]);
    const pack = packMap.get(ingest.platformPackId);
    const row = toRowDto(ingest, pack);

    return {
      ...row,
      body: ingest.body,
      ctaText: ingest.ctaText,
      destinationUrl: ingest.destinationUrl,
      trackingCode: ingest.trackingCode,
      approvalId: ingest.approvalId,
      contentAssetId: ingest.contentAssetId,
    };
  }

  async findIngestForPublish(id: string) {
    return prisma.pendingPublishContent.findFirst({
      where: { id, platformName: { in: [...PAP_CONTENT_PLATFORMS] } },
    });
  }

  async loadPackWithTopic(platformPackId: string) {
    return prisma.platformPack.findUnique({
      where: { id: platformPackId },
      include: {
        contentAsset: {
          select: { topicId: true, heroImageUrl: true, topic: { select: { status: true } } },
        },
        destination: { select: { seoCluster: true } },
        publicationRecords: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
  }

  private async loadPackContext(platformPackIds: string[]): Promise<Map<string, PackContext>> {
    if (platformPackIds.length === 0) return new Map();

    const packs = await prisma.platformPack.findMany({
      where: { id: { in: platformPackIds } },
      include: {
        destination: { select: { seoCluster: true } },
        publicationRecords: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });

    return new Map(
      packs.map((pack) => [
        pack.id,
        {
          publishStatus: pack.publishStatus,
          seoCluster: pack.destination?.seoCluster ?? null,
          scheduledAt: pack.scheduledAt,
          publication: pack.publicationRecords[0]
            ? {
                platformPostUrl: pack.publicationRecords[0].platformPostUrl,
                publishedAt: pack.publicationRecords[0].publishedAt,
                replayMetadata: pack.publicationRecords[0].replayMetadata,
              }
            : null,
        },
      ]),
    );
  }
}

export const articlePublishRepository = new ArticlePublishRepository();
