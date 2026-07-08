import { ForbiddenError, NotFoundError, ValidationError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import {
  ApprovalStatus,
  ContentLifecycleControlState,
  ContentLifecycleState,
  PermissionLevel,
  TransitionActorType,
} from '../models/enums';
import type { ApprovalActionInput } from '../models/approval-center.schema';
import type { ApprovalCenterRowDto } from '../models/approval-center.types';
import type { WorkPacketData } from '../models/work-packet.types';
import {
  approvalCenterRepository,
  type ApprovalCenterRepository,
} from '../repositories/approval-center.repository';
import { contentLifecycleService } from './content-lifecycle.service';
import { syncResubmitAfterRegenerate } from './resubmit-after-regenerate.service';
import { runWorkPacketPipeline } from '../agents/work-packet/work-packet-pipeline';
import {
  acknowledgeVoiceFlags,
  hasBlockingVoiceFlags,
} from '../utils/voice-check.util';

function nowIso(): string {
  return new Date().toISOString();
}

function appendAudit(
  data: WorkPacketData,
  status: string,
  actor: string,
  note: string,
): WorkPacketData {
  return {
    ...data,
    auditTrail: [
      ...data.auditTrail,
      { timestamp: nowIso(), status, actor, note },
    ],
  };
}

function canApprove(row: ApprovalCenterRowDto): { allowed: boolean; reason?: string } {
  if (row.isLocked || row.approvalStatus === ApprovalStatus.REJECTED) {
    return { allowed: false, reason: 'Rejected items must re-enter via content queue.' };
  }
  if (row.approvalStatus !== ApprovalStatus.PENDING) {
    return { allowed: false, reason: 'Only pending items can be approved.' };
  }
  if (!row.evidencePacketId) {
    return { allowed: false, reason: 'Evidence packet required before approval.' };
  }
  if (row.claimMap.some((c) => c.status === 'BLOCKED')) {
    return { allowed: false, reason: 'Resolve blocked claims first.' };
  }
  if (row.sourceFreshness === 'STALE') {
    return { allowed: false, reason: 'Stale source must be refreshed before approval.' };
  }
  if (hasBlockingVoiceFlags(row.voiceCheck)) {
    return {
      allowed: false,
      reason: 'Acknowledge or resolve voice check flags before approving.',
    };
  }
  if (row.confidentialityCheck.status === 'FLAGGED') {
    return { allowed: false, reason: 'Confidentiality flag must be resolved before approving.' };
  }
  if (!row.ctaText?.trim() || !row.destinationUrl?.trim()) {
    return { allowed: false, reason: 'CTA routing must be assigned before approval.' };
  }
  return { allowed: true };
}

async function ensureApprovalRecord(
  contentAssetId: string,
  evidencePacketId: string | null,
): Promise<string> {
  const pending = await prisma.approvalRecord.findFirst({
    where: {
      contentId: contentAssetId,
      approvalStatus: ApprovalStatus.PENDING,
    },
    orderBy: { createdAt: 'desc' },
  });
  if (pending) return pending.id;

  const revision = await prisma.approvalRecord.findFirst({
    where: {
      contentId: contentAssetId,
      approvalStatus: ApprovalStatus.REVISION_REQUIRED,
    },
    orderBy: { createdAt: 'desc' },
  });
  if (revision) return revision.id;

  const latest = await prisma.approvalRecord.findFirst({
    where: { contentId: contentAssetId },
    orderBy: { createdAt: 'desc' },
  });
  if (latest) return latest.id;

  const created = await prisma.approvalRecord.create({
    data: {
      contentId: contentAssetId,
      evidencePacketId,
      approvalStatus: ApprovalStatus.PENDING,
      releaseSupportStatus: 'SUPPORTED',
    },
  });
  return created.id;
}

type ApprovalActor = {
  type: typeof TransitionActorType.USER;
  userId: string;
  permissionLevel: PermissionLevel;
};

async function ensureTopicReadyForApproval(
  topicId: string,
  actor: ApprovalActor,
  contentAssetId: string,
): Promise<void> {
  const topic = await prisma.topic.findUnique({ where: { id: topicId } });
  if (!topic) throw new NotFoundError('Topic not found for approval item');

  let status = topic.status as ContentLifecycleState;

  if (status === ContentLifecycleState.APPROVAL_PENDING) return;

  if (
    status === ContentLifecycleState.REVISION_REQUIRED ||
    status === ContentLifecycleState.DRAFTING ||
    status === ContentLifecycleState.REVIEW_PENDING
  ) {
    const warnings = await syncResubmitAfterRegenerate({ topicId, contentAssetId });
    if (warnings.length) {
      throw new ValidationError(warnings.join(' '));
    }
    const refreshed = await prisma.topic.findUnique({ where: { id: topicId } });
    status = (refreshed?.status ?? status) as ContentLifecycleState;
    if (status === ContentLifecycleState.APPROVAL_PENDING) return;
  }

  if (status === ContentLifecycleState.REVIEW_PENDING) {
    const asset = await prisma.contentAsset.findFirst({
      where: { topicId, archivedFlag: false },
      orderBy: { versionNumber: 'desc' },
      select: { ctaId: true, destinationId: true },
    });
    if (!asset?.ctaId || !asset?.destinationId) {
      throw new ValidationError(
        'CTA and destination must be assigned before promoting to approval pending.',
      );
    }

    await contentLifecycleService.transition({
      topicId,
      toState: ContentLifecycleState.APPROVAL_PENDING,
      actor,
      reason: 'Promoted to approval pending via Approval Center',
    });
    return;
  }

  throw new ValidationError(
    `Cannot approve while topic is ${status}. Regenerate the draft in Content if it was sent back.`,
  );
}

export class ApprovalCenterService {
  constructor(private readonly repo: ApprovalCenterRepository = approvalCenterRepository) {}

  listApprovals(): Promise<ApprovalCenterRowDto[]> {
    return this.repo.listApprovalQueue();
  }

  async submitForApproval(
    contentAssetId: string,
    reviewerId: string,
    initiatorName?: string,
  ): Promise<ApprovalCenterRowDto> {
    const asset = await prisma.contentAsset.findUnique({
      where: { id: contentAssetId },
      select: { topicId: true, contentBody: true },
    });
    if (!asset?.contentBody) {
      throw new ValidationError('Content asset must have a draft before approval submission');
    }

    await runWorkPacketPipeline({
      topicId: asset.topicId,
      contentAssetId,
      reviewerId,
      initiatorName,
    });

    const row = await this.repo.getByContentAssetId(contentAssetId);
    if (!row) throw new NotFoundError('Approval item not found after work packet assembly');
    return row;
  }

  async performAction(
    contentAssetId: string,
    input: ApprovalActionInput,
    actorUserId: string,
    actorName: string,
    permissionLevel: PermissionLevel,
  ): Promise<ApprovalCenterRowDto> {
    const asset = await prisma.contentAsset.findUnique({
      where: { id: contentAssetId },
      include: {
        approvalRecords: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!asset) throw new NotFoundError('Approval item not found');

    const row = await this.repo.getByContentAssetId(contentAssetId);
    if (!row) throw new NotFoundError('Work packet not assembled for this content asset');

    const wp = await this.repo.getWorkPacketData(contentAssetId);
    if (!wp) throw new NotFoundError('Work packet data missing');

    const approvalRecordId = await ensureApprovalRecord(
      contentAssetId,
      asset.evidencePacketId,
    );
    const latestApproval = asset.approvalRecords[0];

    const actor = {
      type: TransitionActorType.USER,
      userId: actorUserId,
      permissionLevel,
    };

    switch (input.action) {
      case 'approve': {
        let approvalRow = row;
        const topicBefore = await prisma.topic.findUnique({ where: { id: asset.topicId } });
        if (
          row.approvalStatus === ApprovalStatus.APPROVED &&
          topicBefore?.status !== ContentLifecycleState.APPROVED
        ) {
          await prisma.approvalRecord.update({
            where: { id: approvalRecordId },
            data: {
              approvalStatus: ApprovalStatus.PENDING,
              approverUserId: null,
              approvedVersion: null,
              approvedAt: null,
            },
          });
          const refreshedRow = await this.repo.getByContentAssetId(contentAssetId);
          if (refreshedRow) approvalRow = refreshedRow;
        }

        const gate = canApprove(approvalRow);
        if (!gate.allowed) throw new ValidationError(gate.reason ?? 'Cannot approve');

        if (permissionLevel !== PermissionLevel.APPROVER && permissionLevel !== PermissionLevel.ADMIN) {
          throw new ForbiddenError('APPROVER permission required to approve public release');
        }

        const topic = await prisma.topic.findUnique({ where: { id: asset.topicId } });
        if (topic?.controlState) {
          throw new ValidationError(
            `Item is ${topic.controlState} — release before approving`,
          );
        }

        await ensureTopicReadyForApproval(asset.topicId, actor, contentAssetId);

        await contentLifecycleService.transition({
          topicId: asset.topicId,
          toState: ContentLifecycleState.APPROVED,
          actor,
          reason: 'CPA approved via Approval Center',
        });

        await prisma.approvalRecord.update({
          where: { id: approvalRecordId },
          data: {
            approvalStatus: ApprovalStatus.APPROVED,
            approverUserId: actorUserId,
            approvedVersion: asset.versionNumber,
            approvedAt: new Date(),
            approvalNotes: 'CPA approval recorded via Approval Center',
          },
        });

        const updatedWp = appendAudit(
          { ...wp, isLocked: false, modifiedAfterApproval: false },
          'APPROVED',
          actorName,
          `${actorName} — v${asset.versionNumber} — timestamp recorded`,
        );
        await this.repo.updateWorkPacketData(contentAssetId, updatedWp);
        break;
      }
      case 'revision': {
        const topic = await prisma.topic.findUnique({ where: { id: asset.topicId } });
        const topicStatus = topic?.status as ContentLifecycleState;
        const alreadySentBack =
          topicStatus === ContentLifecycleState.REVISION_REQUIRED ||
          row.approvalStatus === ApprovalStatus.REVISION_REQUIRED;

        if (!alreadySentBack) {
          const revisionAllowedFrom = new Set<ContentLifecycleState>([
            ContentLifecycleState.REVIEW_PENDING,
            ContentLifecycleState.APPROVAL_PENDING,
          ]);

          if (!revisionAllowedFrom.has(topicStatus)) {
            const liveOnSite = new Set<ContentLifecycleState>([
              ContentLifecycleState.PUBLISHED,
              ContentLifecycleState.SCHEDULED,
              ContentLifecycleState.ANALYTICS_ACTIVE,
            ]);
            throw new ValidationError(
              liveOnSite.has(topicStatus)
                ? 'This article is already on the website. Open Content to edit it.'
                : `Cannot send back while article is ${topicStatus}.`,
            );
          }
        }

        await prisma.approvalRecord.update({
          where: { id: approvalRecordId },
          data: {
            approvalStatus: ApprovalStatus.REVISION_REQUIRED,
            revisionRequiredFlag: true,
            approvalNotes: input.revisionNote ?? 'Revision requested',
          },
        });

        if (!alreadySentBack) {
          await contentLifecycleService.transition({
            topicId: asset.topicId,
            toState: ContentLifecycleState.REVISION_REQUIRED,
            actor,
            reason: input.revisionNote ?? 'Revision requested via Approval Center',
          });
        }

        const updatedWp = appendAudit(
          {
            ...wp,
            revisionNote: input.revisionNote,
            revisionSentAtVersion:
              wp.revisionSentAtVersion ?? asset.versionNumber,
          },
          alreadySentBack ? 'REVISION NOTE UPDATED' : 'REVISION REQUIRED',
          actorName,
          input.revisionNote ?? 'Revision requested',
        );
        await this.repo.updateWorkPacketData(contentAssetId, updatedWp);
        break;
      }
      case 'hold': {
        const topic = await prisma.topic.findUnique({ where: { id: asset.topicId } });
        if (!topic?.controlState) {
          await contentLifecycleService.enterControlState({
            topicId: asset.topicId,
            controlState: ContentLifecycleControlState.HOLD,
            actor,
            reason: 'Held via Approval Center — will not schedule until released',
          });
        }

        await prisma.approvalRecord.update({
          where: { id: approvalRecordId },
          data: { approvalStatus: ApprovalStatus.HOLD },
        });

        const updatedWp = appendAudit(
          wp,
          'HELD',
          actorName,
          'Item held — will not schedule until released',
        );
        await this.repo.updateWorkPacketData(contentAssetId, updatedWp);
        break;
      }
      case 'reject': {
        await prisma.approvalRecord.update({
          where: { id: approvalRecordId },
          data: {
            approvalStatus: ApprovalStatus.REJECTED,
            approvalNotes: [input.rejectReason, input.rejectDetail].filter(Boolean).join(' — '),
          },
        });

        const updatedWp = appendAudit(
          { ...wp, isLocked: true },
          'REJECTED',
          actorName,
          [input.rejectReason, input.rejectDetail].filter(Boolean).join(' — '),
        );
        await this.repo.updateWorkPacketData(contentAssetId, updatedWp);
        break;
      }
      case 'escalate': {
        const topic = await prisma.topic.findUnique({ where: { id: asset.topicId } });
        if (!topic?.controlState) {
          await contentLifecycleService.enterControlState({
            topicId: asset.topicId,
            controlState: ContentLifecycleControlState.ESCALATED,
            actor,
            reason: 'Escalated via Approval Center — flagged for senior review',
          });
        }

        await prisma.approvalRecord.update({
          where: { id: approvalRecordId },
          data: { approvalStatus: ApprovalStatus.ESCALATED },
        });

        const updatedWp = appendAudit(
          wp,
          'ESCALATED',
          actorName,
          'Escalated — flagged for senior review',
        );
        await this.repo.updateWorkPacketData(contentAssetId, updatedWp);
        break;
      }
      case 'release': {
        const topic = await prisma.topic.findUnique({ where: { id: asset.topicId } });
        if (topic?.controlState) {
          await contentLifecycleService.clearControlState({
            topicId: asset.topicId,
            actor,
            reason: 'Released via Approval Center — returned to pending review queue',
          });
        }

        if (
          latestApproval?.approvalStatus === ApprovalStatus.HOLD ||
          latestApproval?.approvalStatus === ApprovalStatus.ESCALATED ||
          row.approvalStatus === ApprovalStatus.HOLD ||
          row.approvalStatus === ApprovalStatus.ESCALATED
        ) {
          await prisma.approvalRecord.update({
            where: { id: approvalRecordId },
            data: { approvalStatus: ApprovalStatus.PENDING },
          });
        } else {
          throw new ValidationError('Only held or escalated items can be released');
        }

        const updatedWp = appendAudit(
          wp,
          'RELEASED',
          actorName,
          'Item released — returned to pending review queue',
        );
        await this.repo.updateWorkPacketData(contentAssetId, updatedWp);
        break;
      }
      case 'acknowledge_voice': {
        if (
          permissionLevel !== PermissionLevel.APPROVER &&
          permissionLevel !== PermissionLevel.ADMIN
        ) {
          throw new ForbiddenError('APPROVER permission required to acknowledge voice flags');
        }

        const voiceCheck = wp.voiceCheck;
        if (!voiceCheck?.flags?.length) {
          throw new ValidationError('No voice check flags to acknowledge');
        }

        const acknowledged = acknowledgeVoiceFlags(voiceCheck, nowIso());
        const updatedOpenIssues = (wp.openIssues ?? []).filter(
          (issue) => issue.description !== 'Voice check has unresolved flags',
        );

        const updatedWp = appendAudit(
          {
            ...wp,
            voiceCheck: acknowledged,
            openIssues: updatedOpenIssues,
          },
          'VOICE_ACKNOWLEDGED',
          actorName,
          `${actorName} acknowledged ${voiceCheck.flags.length} voice flag(s)`,
        );
        await this.repo.updateWorkPacketData(contentAssetId, updatedWp);
        break;
      }
    }

    const refreshed = await this.repo.getByContentAssetId(contentAssetId);
    if (!refreshed) throw new NotFoundError('Approval item not found after action');
    return refreshed;
  }
}

export const approvalCenterService = new ApprovalCenterService();
