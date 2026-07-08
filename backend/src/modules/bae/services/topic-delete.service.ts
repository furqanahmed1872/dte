import type { Prisma } from '@prisma/client';
import { prisma } from '../../../lib/prisma';
import { ConflictError, NotFoundError } from '../../../errors/app-error';
import { ContentLifecycleState, PublishStatus } from '../models/enums';

const PUBLISHED_TOPIC_STATUSES = new Set<string>([
  ContentLifecycleState.PUBLISHED,
  ContentLifecycleState.ANALYTICS_ACTIVE,
]);

type Tx = Prisma.TransactionClient;

export async function assertTopicDeletable(topicId: string): Promise<void> {
  const topic = await prisma.topic.findUnique({
    where: { id: topicId },
    select: { id: true, status: true },
  });
  if (!topic) throw new NotFoundError('Topic not found');

  if (PUBLISHED_TOPIC_STATUSES.has(topic.status)) {
    throw new ConflictError('Cannot delete a topic that has been published to PAP');
  }

  const contentAssetIds = (
    await prisma.contentAsset.findMany({
      where: { topicId },
      select: { id: true },
    })
  ).map((row) => row.id);

  if (!contentAssetIds.length) return;

  const publishedPack = await prisma.platformPack.findFirst({
    where: {
      contentId: { in: contentAssetIds },
      publishStatus: PublishStatus.PUBLISHED,
    },
    select: { id: true },
  });
  if (publishedPack) {
    throw new ConflictError('Cannot delete a topic with content published to PAP');
  }

  const publishedIngest = await prisma.pendingPublishContent.findFirst({
    where: {
      contentAssetId: { in: contentAssetIds },
      ingestStatus: 'PUBLISHED',
    },
    select: { id: true },
  });
  if (publishedIngest) {
    throw new ConflictError('Cannot delete a topic with content published to PAP');
  }

  const packIds = (
    await prisma.platformPack.findMany({
      where: { contentId: { in: contentAssetIds } },
      select: { id: true },
    })
  ).map((row) => row.id);

  if (packIds.length) {
    const publishedRecord = await prisma.publicationRecord.findFirst({
      where: {
        platformPackId: { in: packIds },
        publishStatus: PublishStatus.PUBLISHED,
      },
      select: { id: true },
    });
    if (publishedRecord) {
      throw new ConflictError('Cannot delete a topic with content published to PAP');
    }
  }
}

async function deleteContentAssetDependents(tx: Tx, contentAssetId: string): Promise<void> {
  const packIds = (
    await tx.platformPack.findMany({
      where: { contentId: contentAssetId },
      select: { id: true },
    })
  ).map((row) => row.id);

  const approvalIds = (
    await tx.approvalRecord.findMany({
      where: {
        OR: [{ contentId: contentAssetId }, ...(packIds.length ? [{ platformPackId: { in: packIds } }] : [])],
      },
      select: { id: true },
    })
  ).map((row) => row.id);

  if (approvalIds.length) {
    await tx.reviewCertification.deleteMany({
      where: { approvalReferenceId: { in: approvalIds } },
    });
  }

  if (packIds.length) {
    await tx.publicationRecord.deleteMany({
      where: { platformPackId: { in: packIds } },
    });
  }

  if (approvalIds.length) {
    await tx.publicationRecord.deleteMany({
      where: { approvalId: { in: approvalIds } },
    });
    await tx.approvalRecord.deleteMany({
      where: { id: { in: approvalIds } },
    });
  }

  await tx.pendingPublishContent.deleteMany({ where: { contentAssetId } });
  if (packIds.length) {
    await tx.pendingPublishContent.deleteMany({
      where: { platformPackId: { in: packIds } },
    });
  }

  await tx.analyticsEvent.deleteMany({
    where: {
      OR: [
        { contentId: contentAssetId },
        ...(packIds.length ? [{ platformPackId: { in: packIds } }] : []),
      ],
    },
  });

  if (packIds.length) {
    await tx.platformPack.deleteMany({ where: { id: { in: packIds } } });
  }

  await tx.contentAsset.delete({ where: { id: contentAssetId } });
}

async function deleteTopicEvidencePackets(tx: Tx, topicId: string): Promise<void> {
  const packetIds = (
    await tx.evidencePacket.findMany({
      where: { topicId },
      select: { id: true },
    })
  ).map((row) => row.id);

  if (!packetIds.length) return;

  await tx.reviewCertification.deleteMany({
    where: { evidencePacketId: { in: packetIds } },
  });
  await tx.citationRecord.deleteMany({
    where: { evidencePacketId: { in: packetIds } },
  });
  await tx.evidencePacketAuthoritySource.deleteMany({
    where: { evidencePacketId: { in: packetIds } },
  });
  await tx.evidencePacket.deleteMany({ where: { topicId } });
}

export async function deleteTopicWithDependents(topicId: string): Promise<boolean> {
  const topic = await prisma.topic.findUnique({ where: { id: topicId }, select: { id: true } });
  if (!topic) return false;

  await assertTopicDeletable(topicId);

  await prisma.$transaction(async (tx) => {
    const contentAssetIds = (
      await tx.contentAsset.findMany({
        where: { topicId },
        select: { id: true },
      })
    ).map((row) => row.id);

    for (const contentAssetId of contentAssetIds) {
      await deleteContentAssetDependents(tx, contentAssetId);
    }

    await deleteTopicEvidencePackets(tx, topicId);
    await tx.contentGenerationJob.deleteMany({ where: { topicId } });
    await tx.sourceFetchLog.deleteMany({ where: { topicId } });
    await tx.topicSource.deleteMany({ where: { topicId } });
    await tx.contentLifecycleEvent.deleteMany({ where: { topicId } });
    await tx.topicCampaign.deleteMany({ where: { topicId } });
    await tx.topic.delete({ where: { id: topicId } });
  });

  return true;
}
