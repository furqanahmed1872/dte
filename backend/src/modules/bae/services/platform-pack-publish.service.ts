import { NotFoundError, ValidationError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import { PermissionLevel, PublishStatus } from '../models/enums';
import { platformPackRepository, type PlatformPackRepository } from '../repositories/platform-pack.repository';
import { platformPackService, type PlatformPackActor } from './platform-pack.service';
import {
  articlePublishService,
  type PublishActor,
} from '../../pap/services/article-publish.service';

export type PublishPlatformPackOptions = {
  schedulerReference?: string;
};

export type PublishPlatformPackResult = {
  platformPackId: string;
  papIngestId: string;
  platformPostUrl: string;
  publishStatus: string;
};

const SCHEDULER_ACTOR: PublishActor = {
  userId: 'system',
  permissionLevel: PermissionLevel.ADMIN,
};

export class PlatformPackPublishService {
  constructor(
    private readonly repo: PlatformPackRepository = platformPackRepository,
  ) {}

  async publishPlatformPack(
    packId: string,
    actor: PublishActor | PlatformPackActor,
    options: PublishPlatformPackOptions = {},
  ): Promise<PublishPlatformPackResult> {
    const pack = await this.repo.findByIdForSend(packId);
    if (!pack) throw new NotFoundError(`Platform pack ${packId} not found`);

    if (pack.publishStatus === PublishStatus.PUBLISHED) {
      throw new ValidationError('Platform pack is already published');
    }

    const now = new Date();
    await prisma.platformPack.update({
      where: { id: packId },
      data: {
        schedulerLastAttemptAt: now,
        schedulerAttemptCount: { increment: 1 },
      },
    });

    try {
      let papIngestId = pack.papIngestId;
      if (!papIngestId) {
        const handoff = await platformPackService.sendToPap(packId, actor);
        papIngestId = handoff.papIngestId;
      }

      const publishActor: PublishActor =
        'userId' in actor
          ? { userId: actor.userId, permissionLevel: actor.permissionLevel }
          : SCHEDULER_ACTOR;

      const result = await articlePublishService.publishArticle(papIngestId, publishActor, {
        schedulerReference: options.schedulerReference,
      });

      await prisma.platformPack.update({
        where: { id: packId },
        data: { schedulerLastError: null },
      });

      return {
        platformPackId: packId,
        papIngestId: result.articleId,
        platformPostUrl: result.platformPostUrl,
        publishStatus: result.publishStatus,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown publish error';
      await prisma.platformPack.update({
        where: { id: packId },
        data: {
          schedulerLastError: message.slice(0, 2000),
          publishStatus: PublishStatus.FAILED,
        },
      });
      throw err;
    }
  }

  async processDueScheduledPublishes(): Promise<{
    attempted: number;
    published: number;
    failed: number;
  }> {
    const { randomUUID } = await import('node:crypto');
    const schedulerRunId = randomUUID();
    const due = await this.repo.listDueForPublish(new Date());
    let published = 0;
    let failed = 0;

    for (const pack of due) {
      if (pack.publishStatus === PublishStatus.PUBLISHED) continue;
      try {
        await this.publishPlatformPack(
          pack.id,
          { userId: 'system', permissionLevel: PermissionLevel.ADMIN },
          { schedulerReference: schedulerRunId },
        );
        published += 1;
      } catch {
        failed += 1;
      }
    }

    return { attempted: due.length, published, failed };
  }
}

export const platformPackPublishService = new PlatformPackPublishService();
