import { prisma } from '../../../lib/prisma';
import { ApprovalStatus, ContentLifecycleState, TransitionActorType } from '../models/enums';
import { contentLifecycleService } from './content-lifecycle.service';
import { ensureTopicReviewReadyForApproval } from './topic-review-sync.service';

const SYSTEM_ACTOR = {
  type: TransitionActorType.SYSTEM,
  agent: 'resubmit-after-regenerate',
} as const;

/**
 * After a full regenerate on a sent-back article:
 * REVISION_REQUIRED → DRAFTING → REVIEW_PENDING → APPROVAL_PENDING
 * and reopen the approval record as PENDING.
 */
export async function syncResubmitAfterRegenerate(params: {
  topicId: string;
  contentAssetId: string;
  reason?: string;
}): Promise<string[]> {
  const warnings: string[] = [];
  const reason = params.reason ?? 'Draft regenerated after send-back';

  const topic = await prisma.topic.findUnique({
    where: { id: params.topicId },
    select: { status: true },
  });
  if (!topic) {
    warnings.push('Topic not found during resubmit sync');
    return warnings;
  }

  const status = topic.status as ContentLifecycleState;
  if (
    status !== ContentLifecycleState.REVISION_REQUIRED &&
    status !== ContentLifecycleState.DRAFTING &&
    status !== ContentLifecycleState.REVIEW_PENDING
  ) {
    return warnings;
  }

  let nextStatus: ContentLifecycleState = status;

  if (
    status === ContentLifecycleState.REVISION_REQUIRED ||
    status === ContentLifecycleState.DRAFTING
  ) {
    nextStatus = await ensureTopicReviewReadyForApproval(params.topicId, reason, SYSTEM_ACTOR);
    if (
      nextStatus === ContentLifecycleState.REVISION_REQUIRED ||
      nextStatus === ContentLifecycleState.DRAFTING
    ) {
      warnings.push(`Topic stayed ${nextStatus} after regenerate — could not enter review`);
      return warnings;
    }
  }

  const refreshed = await prisma.topic.findUnique({
    where: { id: params.topicId },
    select: { status: true },
  });
  nextStatus = (refreshed?.status ?? nextStatus) as ContentLifecycleState;

  if (nextStatus === ContentLifecycleState.REVIEW_PENDING) {
    try {
      await contentLifecycleService.transition({
        topicId: params.topicId,
        toState: ContentLifecycleState.APPROVAL_PENDING,
        actor: SYSTEM_ACTOR,
        reason: 'Regenerated draft ready for CPA approval',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Approval pending sync failed';
      warnings.push(message);
    }
  }

  const revisionRecord = await prisma.approvalRecord.findFirst({
    where: {
      contentId: params.contentAssetId,
      approvalStatus: ApprovalStatus.REVISION_REQUIRED,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (revisionRecord) {
    await prisma.approvalRecord.update({
      where: { id: revisionRecord.id },
      data: {
        approvalStatus: ApprovalStatus.PENDING,
        revisionRequiredFlag: false,
        approvalNotes: 'Resubmitted after revision',
      },
    });
  } else {
    const pending = await prisma.approvalRecord.findFirst({
      where: {
        contentId: params.contentAssetId,
        approvalStatus: ApprovalStatus.PENDING,
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!pending) {
      const asset = await prisma.contentAsset.findUnique({
        where: { id: params.contentAssetId },
        select: { evidencePacketId: true },
      });
      await prisma.approvalRecord.create({
        data: {
          contentId: params.contentAssetId,
          evidencePacketId: asset?.evidencePacketId ?? null,
          approvalStatus: ApprovalStatus.PENDING,
          releaseSupportStatus: 'SUPPORTED',
        },
      });
    }
  }

  return warnings;
}
