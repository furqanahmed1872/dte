import { NotFoundError, ValidationError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import {
  ContentLifecycleState,
  PermissionLevel,
  PlatformName,
  PublishStatus,
  ScheduleStatus,
  TransitionActorType,
} from '../models/enums';
import type { SchedulePlatformPackInput, UpdatePlatformPackInput } from '../models/platform-pack.schema';
import type { CalendarEventDto, PlatformPackRowDto, SendToPapResultDto } from '../models/platform-pack.types';
import { platformPackRepository, type PlatformPackRepository } from '../repositories/platform-pack.repository';
import { contentLifecycleService } from './content-lifecycle.service';
import { platformPackPublishService } from './platform-pack-publish.service';
import { stripSourceAttribution } from '../utils/strip-source-attribution';

const SENDABLE_STATUSES = new Set<string>([
  PublishStatus.APPROVED,
  PublishStatus.SCHEDULED,
  PublishStatus.PENDING_APPROVAL,
  PublishStatus.FAILED,
]);

export type PlatformPackActor = {
  userId: string;
  permissionLevel: PermissionLevel;
};

export class PlatformPackService {
  constructor(private readonly repo: PlatformPackRepository = platformPackRepository) {}

  async listDashboardPacks(): Promise<PlatformPackRowDto[]> {
    return this.repo.listDashboardPacks();
  }

  async listByContentId(contentId: string): Promise<PlatformPackRowDto[]> {
    return this.repo.listByContentId(contentId);
  }

  async listCalendar(): Promise<CalendarEventDto[]> {
    return this.repo.listCalendarEvents();
  }

  async updatePack(id: string, input: UpdatePlatformPackInput): Promise<PlatformPackRowDto> {
    const pack = await this.repo.findById(id);
    if (!pack) throw new NotFoundError(`Platform pack ${id} not found`);

    const data: { platformCopy?: string; publishStatus?: string } = {};
    if (input.platformCopy !== undefined) {
      data.platformCopy = input.platformCopy;
    }
    if (input.markReviewed && pack.publishStatus === PublishStatus.DRAFT) {
      data.publishStatus = PublishStatus.APPROVED;
    }

    if (Object.keys(data).length === 0) {
      throw new ValidationError('No updates provided');
    }

    await prisma.platformPack.update({ where: { id }, data });
    const updated = await this.repo.findDtoById(id);
    if (!updated) throw new NotFoundError(`Platform pack ${id} not found`);
    return updated;
  }

  async schedulePack(
    id: string,
    input: SchedulePlatformPackInput,
    actor: PlatformPackActor,
  ): Promise<PlatformPackRowDto> {
    const pack = await this.repo.findById(id);
    if (!pack) throw new NotFoundError(`Platform pack ${id} not found`);

    if (pack.publishStatus === PublishStatus.DRAFT) {
      throw new ValidationError('Review this platform pack before scheduling');
    }
    if (!pack.ctaId || !pack.destinationId) {
      throw new ValidationError('Assign CTA routing before scheduling');
    }

    const scheduledAt = new Date(input.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) {
      throw new ValidationError('Invalid scheduledAt');
    }

    const approvalId = await this.repo.getLatestApprovalId(pack.contentId);
    if (!approvalId) {
      throw new ValidationError('Approved release record required before scheduling');
    }

    const topicStatus = pack.contentAsset.topic.status;
    if (topicStatus === ContentLifecycleState.APPROVED) {
      await contentLifecycleService.transition({
        topicId: pack.contentAsset.topicId,
        toState: ContentLifecycleState.SCHEDULED,
        actor: {
          type: TransitionActorType.USER,
          userId: actor.userId,
          permissionLevel: actor.permissionLevel,
        },
        reason: `Scheduled platform pack ${pack.platformName}`,
      });
    }

    await prisma.platformPack.update({
      where: { id },
      data: {
        scheduledAt,
        scheduleStatus: ScheduleStatus.SCHEDULED,
        publishStatus: PublishStatus.SCHEDULED,
      },
    });

    const refreshed = await this.repo.findById(id);
    if (!refreshed) throw new NotFoundError(`Platform pack ${id} not found`);
    if (!refreshed.papIngestId) {
      await this.sendToPap(id, actor);
    }

    const row = await this.repo.findDtoById(id);
    if (!row) throw new NotFoundError(`Platform pack ${id} not found`);
    return row;
  }

  async sendToPap(id: string, _actor: PlatformPackActor): Promise<SendToPapResultDto> {
    const pack = await this.repo.findByIdForSend(id);
    if (!pack) throw new NotFoundError(`Platform pack ${id} not found`);

    if (pack.papIngestId) {
      throw new ValidationError('This pack was already sent to PAP');
    }
    if (!SENDABLE_STATUSES.has(pack.publishStatus)) {
      throw new ValidationError(`Cannot send pack with status ${pack.publishStatus}`);
    }
    if (pack.publishStatus === PublishStatus.DRAFT) {
      throw new ValidationError('Review this platform pack before sending to PAP');
    }
    if (!pack.cta?.ctaText || !pack.destination?.destinationUrl) {
      throw new ValidationError('CTA and destination are required before sending to PAP');
    }
    if (!pack.platformCopy?.trim()) {
      throw new ValidationError('Platform copy is empty');
    }
    if (pack.platformName !== PlatformName.BLOG && pack.platformName !== PlatformName.WEBINAR) {
      throw new ValidationError('Only blog and webinar packs can be sent to PAP in this release');
    }

    const approvalId = await this.repo.getLatestApprovalId(pack.contentId);
    if (!approvalId) {
      throw new ValidationError('Approved release record required before sending to PAP');
    }

    const strippedBody = stripSourceAttribution(pack.platformCopy);

    try {
      const result = await prisma.$transaction(async (tx) => {
        const row = await tx.pendingPublishContent.create({
          data: {
            platformPackId: pack.id,
            contentAssetId: pack.contentId,
            platformName: pack.platformName,
            title: pack.contentAsset.contentTitle,
            body: strippedBody,
            ctaText: pack.cta!.ctaText,
            destinationUrl: pack.destination!.destinationUrl,
            trackingCode: pack.cta!.trackingCode,
            approvalId,
            evidencePacketId: pack.contentAsset.evidencePacketId ?? undefined,
            ingestStatus: 'PENDING',
          },
        });

        const keepScheduled =
          pack.scheduleStatus === ScheduleStatus.SCHEDULED ||
          pack.scheduleStatus === ScheduleStatus.RESCHEDULED ||
          pack.scheduledAt != null;

        await tx.platformPack.update({
          where: { id: pack.id },
          data: {
            papIngestId: row.id,
            publishStatus: keepScheduled ? PublishStatus.SCHEDULED : PublishStatus.SENT_TO_PAP,
          },
        });

        return row;
      });

      const updatedPack = await this.repo.findById(pack.id);

      return {
        platformPackId: pack.id,
        papIngestId: result.id,
        ingestStatus: result.ingestStatus,
        publishStatus: (updatedPack?.publishStatus ?? PublishStatus.SENT_TO_PAP) as PublishStatus,
      };
    } catch (err) {
      await prisma.errorEventLog.create({
        data: {
          relatedEntityType: 'PLATFORM_PACK',
          relatedEntityId: pack.id,
          errorType: 'PAP_INGEST_FAILED',
          errorMessage: err instanceof Error ? err.message : 'Unknown ingest error',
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

  async publishPackNow(id: string, actor: PlatformPackActor) {
    return platformPackPublishService.publishPlatformPack(id, actor);
  }
}

export const platformPackService = new PlatformPackService();
