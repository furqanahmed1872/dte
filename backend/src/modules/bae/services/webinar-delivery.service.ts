import type { Prisma } from '@prisma/client';
import { NotFoundError, ValidationError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import type { ContentGenerationGraphState } from '../agents/content-generation.graph';
import { loadContentContextNode } from '../agents/nodes/content-load-context';
import { generateWebinarDeliveryNode } from '../agents/nodes/webinar-generate-delivery';
import type { WebinarDeliveryPackDto } from '../models/webinar-delivery.types';

function seedGraphState(topicId: string): ContentGenerationGraphState {
  return {
    topicId,
    contentType: 'WEBINAR',
    regenerate: false,
    status: 'COMPLETED',
    warnings: [],
    gateFailures: [],
    selectedSourceNames: [],
    topicCategories: [],
    citations: [],
    sourceExcerpts: [],
    blockAttributions: [],
    draftImages: [],
  } as unknown as ContentGenerationGraphState;
}

export async function generateAndPersistWebinarDeliveryPack(
  contentAssetId: string,
): Promise<{ webinarDeliveryPack: WebinarDeliveryPackDto }> {
  const asset = await prisma.contentAsset.findUnique({
    where: { id: contentAssetId },
    select: {
      id: true,
      topicId: true,
      contentType: true,
      contentTitle: true,
      contentBody: true,
      evidencePacketId: true,
    },
  });

  if (!asset) {
    throw new NotFoundError('Content asset not found');
  }
  if (asset.contentType !== 'WEBINAR') {
    throw new ValidationError('Delivery pack generation is only available for webinar content');
  }
  if (!asset.contentBody?.trim()) {
    throw new ValidationError('Webinar detail page draft is missing — regenerate the webinar first');
  }

  const contextPatch = await loadContentContextNode(seedGraphState(asset.topicId));
  if (contextPatch.status === 'BLOCKED') {
    throw new ValidationError(
      contextPatch.blockedReason ?? 'Cannot load source context for delivery pack',
    );
  }

  const deliveryPatch = await generateWebinarDeliveryNode({
    ...seedGraphState(asset.topicId),
    ...contextPatch,
    contentType: 'WEBINAR',
    draftTitle: asset.contentTitle,
    draftBody: asset.contentBody,
    evidencePacketId: asset.evidencePacketId ?? contextPatch.evidencePacketId,
    existingAssetId: asset.id,
  });

  if (deliveryPatch.status === 'BLOCKED' || !deliveryPatch.webinarDeliveryPack) {
    throw new ValidationError(
      deliveryPatch.blockedReason ?? 'Webinar script and slides could not be generated',
    );
  }

  await prisma.contentAsset.update({
    where: { id: contentAssetId },
    data: {
      webinarDeliveryPack: deliveryPatch.webinarDeliveryPack as unknown as Prisma.InputJsonValue,
    },
  });

  return { webinarDeliveryPack: deliveryPatch.webinarDeliveryPack };
}
