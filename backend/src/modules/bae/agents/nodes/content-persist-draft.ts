import { prisma } from '../../../../lib/prisma';
import type { Prisma } from '@prisma/client';
import { ContentLifecycleState, ContentVersionChangeType, TransitionActorType } from '../../models/enums';
import { contentLifecycleService } from '../../services/content-lifecycle.service';
import { contentVersionService } from '../../services/content-version.service';
import { ensureTopicReviewReadyForApproval } from '../../services/topic-review-sync.service';
import { syncResubmitAfterRegenerate } from '../../services/resubmit-after-regenerate.service';
import type { ContentGenerationGraphState } from '../content-generation.graph';
import { resolveDraftImageRowsForPersist } from '../../utils/resolve-draft-image-rows';
import { resolveImageRowsFromDraft } from '../../utils/blog-image-meta-sync';
import { syncBlogImageMetasForAsset } from '../../services/blog-image-meta-sync.service';
import { baeLifecycleLog } from '../../utils/pipeline-logger';

const GRAPH_TRANSITION_SOURCE = 'content-generation-graph';

export async function persistDraftNode(
  state: ContentGenerationGraphState,
): Promise<Partial<ContentGenerationGraphState>> {
  if (state.status === 'BLOCKED' || !state.draftBody || !state.evidencePacketId) {
    return {};
  }

  const attributionJson =
    state.blockAttributions?.length ?
      (state.blockAttributions as unknown as Prisma.InputJsonValue)
    : undefined;

  const deliveryJson =
    state.webinarDeliveryPack ?
      (state.webinarDeliveryPack as unknown as Prisma.InputJsonValue)
    : undefined;

  if (state.contentType === 'WEBINAR' && !state.webinarDeliveryPack) {
    return {
      status: 'BLOCKED',
      blockedReason: 'Webinar script and slides were not generated — try Regenerate.',
    };
  }

  const syncImageMeta = async (
    contentAssetId: string,
    versionNumber: number,
    imageRows: Awaited<ReturnType<typeof resolveDraftImageRowsForPersist>>['images'],
    options?: { dropOlderVersions?: boolean },
  ): Promise<void> => {
    if (options?.dropOlderVersions) {
      await prisma.contentAssetImageMeta.deleteMany({ where: { contentAssetId } });
    } else {
      await prisma.contentAssetImageMeta.deleteMany({
        where: { contentAssetId, versionNumber },
      });
    }
    if (imageRows.length) {
      await prisma.contentAssetImageMeta.createMany({
        data: imageRows.map((img, idx) => ({
          contentAssetId,
          versionNumber,
          placementKey: img.placementKey ?? null,
          sectionHeading: img.sectionHeading ?? null,
          imageUrl: img.imageUrl,
          altText: img.altText,
          description: img.description ?? null,
          tags: img.tags ?? [],
          sortOrder: img.sortOrder ?? idx,
        })),
      });
    }

    await syncBlogImageMetasForAsset(contentAssetId);
  };

  if (state.existingAssetId) {
    const existing = await prisma.contentAsset.findUnique({
      where: { id: state.existingAssetId },
    });

    const previousImages = existing
      ? await prisma.contentAssetImageMeta.findMany({
          where: {
            contentAssetId: existing.id,
            versionNumber: existing.versionNumber,
          },
          orderBy: { sortOrder: 'asc' },
        })
      : [];

    if (state.regenerate && existing?.contentBody?.trim()) {
      await contentVersionService.ensureSnapshotForCurrentVersion(existing, {
        changeType:
          existing.versionNumber <= 1
            ? ContentVersionChangeType.INITIAL
            : ContentVersionChangeType.FULL_REGENERATE,
        changeNote:
          existing.versionNumber <= 1 ? 'Original draft before regeneration' : 'Before full regeneration',
        createdById: state.actorUserId,
      });
    }

    let nextVersion = existing?.versionNumber ?? state.versionNumber ?? 1;
    if (state.regenerate && state.existingAssetId) {
      nextVersion = await contentVersionService.resolveNextRegenerateVersionNumber(
        state.existingAssetId,
        existing?.versionNumber ?? 0,
        state.versionNumber ?? 0,
      );
    }

    const { images: baseImages } =
      resolveDraftImageRowsForPersist({
        draftImages: state.draftImages ?? [],
        draftBody: state.draftBody,
        previousImages,
        preserveImageUrlsOnRegenerate: false,
      });
    const { images, bodyWithoutMetadataBlock } = resolveImageRowsFromDraft(
      state.draftBody,
      baseImages,
      state.draftLengthProfile ? { lengthTier: state.draftLengthProfile.tier } : undefined,
    );

    const asset = await prisma.contentAsset.update({
      where: { id: state.existingAssetId },
      data: {
        contentType: state.contentType ?? 'BLOG',
        contentTitle: state.draftTitle ?? state.topicTitle ?? 'Untitled',
        contentSummary: state.draftSummary ?? null,
        contentBody: bodyWithoutMetadataBlock,
        evidencePacketId: state.evidencePacketId,
        riskLevel: state.gateFailures?.length ? 'MODERATE' : 'LOW',
        versionNumber: nextVersion,
        blockAttributions: attributionJson,
        webinarDeliveryPack: deliveryJson,
      },
    });

    if (state.regenerate) {
      await contentVersionService.recordNewVersion({
        contentAssetId: asset.id,
        versionNumber: nextVersion,
        contentTitle: asset.contentTitle,
        contentSummary: asset.contentSummary,
        contentBody: asset.contentBody ?? bodyWithoutMetadataBlock,
        blockAttributions: state.blockAttributions,
        workPacketData: asset.workPacketData,
        webinarDeliveryPack: state.webinarDeliveryPack,
        changeType: ContentVersionChangeType.FULL_REGENERATE,
        changeNote: 'Full draft regeneration',
        sourceVersionNumber: existing?.versionNumber,
        createdById: state.actorUserId,
      });
    }

    await syncImageMeta(asset.id, nextVersion, images, { dropOlderVersions: Boolean(state.regenerate) });

    return { contentAssetId: asset.id, versionNumber: nextVersion };
  }

  const { images: baseImages } = resolveDraftImageRowsForPersist({
    draftImages: state.draftImages ?? [],
    draftBody: state.draftBody,
  });
  const { images, bodyWithoutMetadataBlock } = resolveImageRowsFromDraft(
    state.draftBody,
    baseImages,
    state.draftLengthProfile ? { lengthTier: state.draftLengthProfile.tier } : undefined,
  );

  const asset = await prisma.contentAsset.create({
    data: {
      topicId: state.topicId,
      contentType: state.contentType ?? 'BLOG',
      contentTitle: state.draftTitle ?? state.topicTitle ?? 'Untitled',
      contentSummary: state.draftSummary ?? null,
      contentBody: bodyWithoutMetadataBlock,
      evidencePacketId: state.evidencePacketId,
      riskLevel: 'LOW',
      approvalRequired: true,
      versionNumber: 1,
      blockAttributions: attributionJson,
      webinarDeliveryPack: deliveryJson,
    },
  });

  await syncImageMeta(asset.id, 1, images);

  await contentVersionService.ensureSnapshotForCurrentVersion(asset, {
    changeType: ContentVersionChangeType.INITIAL,
    changeNote: 'Original draft',
    createdById: state.actorUserId,
  });

  return { contentAssetId: asset.id, versionNumber: 1 };
}

export async function transitionToReviewNode(
  state: ContentGenerationGraphState,
): Promise<Partial<ContentGenerationGraphState>> {
  if (state.status === 'BLOCKED' || !state.contentAssetId) {
    return {};
  }

  const actor = { type: TransitionActorType.AI, agent: 'content-generation-graph' };
  const topic = await prisma.topic.findUnique({ where: { id: state.topicId } });
  if (!topic) return { status: 'BLOCKED', blockedReason: 'Topic missing after persist' };

  const lifecycleWarnings: string[] = [];

  const current = topic.status as ContentLifecycleState;

  baeLifecycleLog.syncStarted({
    topicId: state.topicId,
    initialStatus: current,
    source: GRAPH_TRANSITION_SOURCE,
  });

  if (current === ContentLifecycleState.RESEARCH_NEEDED || current === ContentLifecycleState.INTAKE) {
    try {
      await contentLifecycleService.transition({
        topicId: state.topicId,
        toState: ContentLifecycleState.DRAFTING,
        actor,
        reason: 'Content generation started',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not move topic into Drafting';
      lifecycleWarnings.push(message);
      baeLifecycleLog.transitionFailed({
        topicId: state.topicId,
        fromState: current,
        toState: ContentLifecycleState.DRAFTING,
        actorType: actor.type,
        actorAgent: actor.agent,
        reason: 'Content generation started',
        source: GRAPH_TRANSITION_SOURCE,
        error: message,
      });
    }
  }

  if (
    current === ContentLifecycleState.REVISION_REQUIRED ||
    (state.regenerate && current === ContentLifecycleState.DRAFTING)
  ) {
    const reviewStatus = await ensureTopicReviewReadyForApproval(
      state.topicId,
      state.regenerate ? 'Regenerated draft saved after send-back' : 'Revised draft saved after send-back',
      actor,
    );
    if (reviewStatus === ContentLifecycleState.REVISION_REQUIRED) {
      lifecycleWarnings.push('Topic stayed in Revision Required after draft save');
    }
  }

  const refreshed = await prisma.topic.findUnique({ where: { id: state.topicId } });
  const from = (refreshed?.status ?? current) as ContentLifecycleState;

  if (from === ContentLifecycleState.DRAFTING) {
    try {
      await contentLifecycleService.transition({
        topicId: state.topicId,
        toState: ContentLifecycleState.REVIEW_PENDING,
        actor,
        reason: 'AI draft ready for review',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not move topic into Source Review';
      lifecycleWarnings.push(message);
      baeLifecycleLog.transitionFailed({
        topicId: state.topicId,
        fromState: from,
        toState: ContentLifecycleState.REVIEW_PENDING,
        actorType: actor.type,
        actorAgent: actor.agent,
        reason: 'AI draft ready for review',
        source: GRAPH_TRANSITION_SOURCE,
        error: message,
      });
    }
  } else if (
    from !== ContentLifecycleState.REVIEW_PENDING &&
    from !== ContentLifecycleState.APPROVAL_PENDING &&
    from !== ContentLifecycleState.ANALYTICS_ACTIVE &&
    from !== ContentLifecycleState.PUBLISHED
  ) {
    lifecycleWarnings.push(`Topic left in ${from} — draft saved without status change`);
  }

  const finalTopic = await prisma.topic.findUnique({
    where: { id: state.topicId },
    select: { status: true },
  });

  baeLifecycleLog.syncCompleted({
    topicId: state.topicId,
    initialStatus: current,
    finalStatus: (finalTopic?.status ?? from) as string,
    warnings: lifecycleWarnings,
    source: GRAPH_TRANSITION_SOURCE,
  });

  if (state.regenerate && state.contentAssetId) {
    const resubmitWarnings = await syncResubmitAfterRegenerate({
      topicId: state.topicId,
      contentAssetId: state.contentAssetId,
    });
    lifecycleWarnings.push(...resubmitWarnings);
  }

  if (lifecycleWarnings.length) {
    return {
      warnings: lifecycleWarnings,
    };
  }

  return { status: 'COMPLETED' };
}
