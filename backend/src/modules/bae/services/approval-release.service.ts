import { ForbiddenError, NotFoundError, ValidationError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import {
  ApprovalStatus,
  PermissionLevel,
} from '../models/enums';
import type {
  ApprovalReleasePublishResultDto,
  ApprovalReleaseScheduleIntentDto,
} from '../models/approval-release.types';
import {
  approvalCenterRepository,
  type ApprovalCenterRepository,
} from '../repositories/approval-center.repository';
import { platformPackRepository, type PlatformPackRepository } from '../repositories/platform-pack.repository';
import { approvalCenterService } from './approval-center.service';
import { platformPackPublishService } from './platform-pack-publish.service';

export type ApprovalReleaseActor = {
  userId: string;
  permissionLevel: PermissionLevel;
  displayName: string;
};

export class ApprovalReleaseService {
  constructor(
    private readonly approvalRepo: ApprovalCenterRepository = approvalCenterRepository,
    private readonly packRepo: PlatformPackRepository = platformPackRepository,
  ) {}

  private async ensureApproved(
    contentAssetId: string,
    actor: ApprovalReleaseActor,
  ): Promise<void> {
    const row = await this.approvalRepo.getByContentAssetId(contentAssetId);
    if (!row) throw new NotFoundError('Approval item not found');

    if (row.approvalStatus === ApprovalStatus.APPROVED) return;

    if (actor.permissionLevel !== PermissionLevel.APPROVER && actor.permissionLevel !== PermissionLevel.ADMIN) {
      throw new ForbiddenError('APPROVER permission required to approve public release');
    }

    await approvalCenterService.performAction(
      contentAssetId,
      { action: 'approve' },
      actor.userId,
      actor.displayName,
      actor.permissionLevel,
    );
  }

  private async resolvePack(contentAssetId: string, platform: string) {
    const pack = await this.packRepo.findPublishablePackByContentId(contentAssetId, platform);
    if (!pack) {
      throw new ValidationError('No blog or webinar platform pack found for this content');
    }
    return pack;
  }

  async approveAndPublish(
    contentAssetId: string,
    actor: ApprovalReleaseActor,
  ): Promise<ApprovalReleasePublishResultDto> {
    const row = await this.approvalRepo.getByContentAssetId(contentAssetId);
    if (!row) throw new NotFoundError('Approval item not found');

    await this.ensureApproved(contentAssetId, actor);
    const pack = await this.resolvePack(contentAssetId, row.platform);

    const result = await platformPackPublishService.publishPlatformPack(
      pack.id,
      { userId: actor.userId, permissionLevel: actor.permissionLevel },
    );

    const topic = await prisma.topic.findFirst({
      where: { contentAssets: { some: { id: contentAssetId } } },
      select: { status: true },
    });

    return {
      contentAssetId,
      platformPackId: result.platformPackId,
      papIngestId: result.papIngestId,
      platformPostUrl: result.platformPostUrl,
      publishStatus: result.publishStatus,
      topicStatus: topic?.status ?? null,
    };
  }

  async approveForSchedule(
    contentAssetId: string,
    actor: ApprovalReleaseActor,
  ): Promise<ApprovalReleaseScheduleIntentDto> {
    const row = await this.approvalRepo.getByContentAssetId(contentAssetId);
    if (!row) throw new NotFoundError('Approval item not found');

    await this.ensureApproved(contentAssetId, actor);
    const pack = await this.resolvePack(contentAssetId, row.platform);

    return {
      contentAssetId,
      platformPackId: pack.id,
      platformName: pack.platformName,
      contentTitle: pack.contentAsset.contentTitle,
    };
  }
}

export const approvalReleaseService = new ApprovalReleaseService();
