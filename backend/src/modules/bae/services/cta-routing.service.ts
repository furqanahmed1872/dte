import { ConflictError, NotFoundError, ValidationError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import type { Destination } from '@prisma/client';
import {
  ApprovalStatus,
  ContentLifecycleControlState,
  ContentLifecycleState,
  CtaType,
  DestinationStatus,
  DestinationType,
  type PermissionLevel,
  RiskLevel,
  TransitionActorType,
} from '../models/enums';
import type { AssignRoutingInput } from '../models/routing.schema';
import type { AssignRoutingResultDto, VerifyUrlResultDto } from '../models/routing.types';
import type { WorkPacketAuditEvent, WorkPacketData } from '../models/work-packet.types';
import { approvalCenterRepository } from '../repositories/approval-center.repository';
import { routingRepository, type RoutingRepository } from '../repositories/routing.repository';
import { contentLifecycleService } from './content-lifecycle.service';
import { checkDestinationUrlReachable } from '../utils/destination-url-verify';
import { env } from '../../../config/env';

export function resolveWebsiteBaseUrl(): string {
  return env.WEBSITE_URL.replace(/\/$/, '');
}

/** Approval Center + auto-routing — blog hub on the public website. */
export function resolveBlogCtaUrl(): string {
  return `${resolveWebsiteBaseUrl()}/blog`;
}

/** Approval Center + auto-routing — webinar listing on the public website. */
export function resolveWebinarCtaUrl(): string {
  return env.BAE_DEFAULT_WEBINAR_CTA_URL ?? `${resolveWebsiteBaseUrl()}/webinars`;
}

export function resolveCanonicalCtaDestinationUrl(contentType: string | null | undefined): string {
  if (contentType === 'WEBINAR') return resolveWebinarCtaUrl();
  return resolveBlogCtaUrl();
}

export function isLegacyBookingCtaUrl(url: string | null | undefined): boolean {
  if (!url?.trim()) return false;
  try {
    return new URL(url).pathname.replace(/\/$/, '') === '/book-tax-review';
  } catch {
    return url.includes('book-tax-review');
  }
}

export function shouldNormalizeCtaDestinationUrl(
  contentType: string | null | undefined,
  url: string | null | undefined,
): boolean {
  if (contentType === 'WEBINAR' || contentType === 'BLOG') {
    return url !== resolveCanonicalCtaDestinationUrl(contentType);
  }
  return isLegacyBookingCtaUrl(url);
}

/** BAE Architecture §9.2 — funnel stage → preferred destination type */
export const FUNNEL_DESTINATION_TYPE: Record<string, DestinationType> = {
  CONVERSION: DestinationType.LEAD_MAGNET,
  EDUCATION: DestinationType.SERVICE_PAGE,
  TRUST_BUILDING: DestinationType.PROOF_BEFORE_AUTOMATION_PAGE,
  AWARENESS: DestinationType.BLOG_ARTICLE,
  NURTURE: DestinationType.BLOG_ARTICLE,
  OPTIMIZATION: DestinationType.BLOG_ARTICLE,
};

export function resolveFunnelDestinationType(funnelStage: string | undefined | null): DestinationType {
  if (!funnelStage?.trim()) return DestinationType.BLOG_ARTICLE;
  return FUNNEL_DESTINATION_TYPE[funnelStage.toUpperCase()] ?? DestinationType.BLOG_ARTICLE;
}

export function resolveDefaultCtaLabel(
  funnelStage: string | undefined | null,
  topicTitle: string,
): string {
  const funnel = funnelStage?.toUpperCase() ?? '';
  if (funnel === 'CONVERSION') return 'Download the Free Checklist';
  if (funnel === 'EDUCATION') return 'Schedule a Consultation with Peach State CPA';
  if (/mid-year|checkup/i.test(topicTitle)) return 'Book Your Free Mid-Year Tax Review';
  return 'Book Your Free Tax Planning Consultation';
}

export function resolveWebinarCtaLabel(topicTitle: string): string {
  if (/consultation|review|planning/i.test(topicTitle)) {
    return 'Book Your Free Webinar Consultation';
  }
  return 'Register for the Webinar';
}

export function resolveBlogCtaLabel(): string {
  return 'Read on the Blog';
}

export function resolveDefaultCtaType(funnelStage: string | undefined | null): CtaType {
  const funnel = funnelStage?.toUpperCase() ?? '';
  if (funnel === 'CONVERSION') return CtaType.DOWNLOAD_LEAD_MAGNET;
  if (funnel === 'EDUCATION') return CtaType.SCHEDULE_CALL;
  if (funnel === 'AWARENESS') return CtaType.VISIT_BLOG;
  return CtaType.BOOK_CONSULTATION;
}

export function buildTrackingCode(topicTitle: string, sequence = 1): string {
  const slug = topicTitle
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
  const suffix = String(sequence).padStart(3, '0');
  return `BAE-CTA-${slug || 'CONTENT'}-${suffix}`;
}

export function assertDestinationAssignable(status: string): void {
  if (status !== DestinationStatus.ACTIVE) {
    throw new ValidationError(`Destination must be ACTIVE to assign routing (current: ${status})`);
  }
}

function nowIso(): string {
  return new Date().toISOString();
}

async function resolveContentTypeDestination(isWebinar: boolean): Promise<Destination> {
  const destinationUrl = isWebinar ? resolveWebinarCtaUrl() : resolveBlogCtaUrl();
  const destinationType = isWebinar ? DestinationType.WEBINAR : DestinationType.BLOG_ARTICLE;
  const destinationName = isWebinar
    ? 'Peach State CPA — Webinars'
    : 'Peach State CPA — Tax Insights Blog';

  let destination = await prisma.destination.findFirst({
    where: { destinationStatus: DestinationStatus.ACTIVE, destinationUrl },
    orderBy: { createdAt: 'asc' },
  });

  if (!destination) {
    const byType = await prisma.destination.findFirst({
      where: { destinationStatus: DestinationStatus.ACTIVE, destinationType },
      orderBy: { createdAt: 'asc' },
    });

    if (byType) {
      destination = await prisma.destination.update({
        where: { id: byType.id },
        data: { destinationUrl, destinationName, destinationType },
      });
    }
  }

  if (!destination) {
    destination = await prisma.destination.create({
      data: {
        destinationType,
        destinationName,
        destinationUrl,
        destinationStatus: DestinationStatus.ACTIVE,
      },
    });
  } else if (destination.destinationUrl !== destinationUrl) {
    destination = await prisma.destination.update({
      where: { id: destination.id },
      data: { destinationUrl, destinationName, destinationType },
    });
  }

  return destination;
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

type RoutingActor = {
  userId: string;
  name: string;
  permissionLevel: PermissionLevel;
};

export class CtaRoutingService {
  constructor(private readonly repo: RoutingRepository = routingRepository) {}

  listRoutingQueue() {
    return this.repo.listRoutingQueue();
  }

  listDestinations(status?: DestinationStatus) {
    return this.repo.listDestinations(status);
  }

  createDestination(input: Parameters<RoutingRepository['createDestination']>[0]) {
    return this.repo.createDestination(input);
  }

  async updateDestination(id: string, input: Parameters<RoutingRepository['updateDestination']>[1]) {
    const existing = await this.repo.getDestinationById(id);
    if (!existing) throw new NotFoundError('Destination not found');
    return this.repo.updateDestination(id, input);
  }

  async retireDestination(id: string, force = false) {
    const existing = await this.repo.getDestinationById(id);
    if (!existing) throw new NotFoundError('Destination not found');

    const usage = await this.repo.countDestinationUsage(id);
    if (usage > 0 && !force) {
      throw new ConflictError(
        `Destination is referenced by ${usage} record(s). Pass force=true to archive anyway.`,
      );
    }

    return this.repo.retireDestination(id);
  }

  async verifyUrl(url: string): Promise<VerifyUrlResultDto> {
    const status = await checkDestinationUrlReachable(url);
    return { status };
  }

  async assignDefaultRouting(params: {
    contentAssetId: string;
    funnelStage: string;
    topicTitle: string;
    contentType?: string;
    auditTrail?: WorkPacketAuditEvent[];
    actorName?: string;
  }): Promise<{
    ctaLabel: string;
    ctaDestinationUrl: string;
    ctaId: string;
    destinationId: string;
    auditTrail: WorkPacketAuditEvent[];
  }> {
    const isWebinar = params.contentType === 'WEBINAR';
    const isBlog = params.contentType === 'BLOG';
    let destination: Destination;

    if (isWebinar || isBlog) {
      destination = await resolveContentTypeDestination(isWebinar);
    } else {
      const destinationType = resolveFunnelDestinationType(params.funnelStage);
      const found = await prisma.destination.findFirst({
        where: { destinationStatus: DestinationStatus.ACTIVE, destinationType },
        orderBy: { createdAt: 'asc' },
      });

      destination =
        found ??
        (await prisma.destination.findFirst({
          where: {
            destinationStatus: DestinationStatus.ACTIVE,
            destinationUrl: { contains: resolveWebsiteBaseUrl().replace(/^https?:\/\//, '') },
          },
          orderBy: { createdAt: 'asc' },
        })) ??
        (await prisma.destination.create({
          data: {
            destinationType: DestinationType.BLOG_ARTICLE,
            destinationName: 'Peach State CPA — Tax Insights Blog',
            destinationUrl: resolveBlogCtaUrl(),
            destinationStatus: DestinationStatus.ACTIVE,
          },
        }));
    }

    const ctaText = isWebinar
      ? resolveWebinarCtaLabel(params.topicTitle)
      : isBlog
        ? resolveBlogCtaLabel()
        : resolveDefaultCtaLabel(params.funnelStage, params.topicTitle);
    const ctaType = isWebinar
      ? CtaType.BOOK_CONSULTATION
      : isBlog
        ? CtaType.VISIT_BLOG
        : resolveDefaultCtaType(params.funnelStage);

    const result = await this.assignRoutingToContentAsset(
      params.contentAssetId,
      {
        destinationId: destination.id,
        ctaText,
        ctaType,
      },
      undefined,
      {
        auditActor: params.actorName ?? 'Agent 8 — CTA + Funnel Routing',
        auditNotePrefix: 'Auto-assigned',
        skipPostApproveGovernance: true,
      },
    );

    const priorTrail = params.auditTrail ?? [];
    return {
      ctaLabel: result.ctaText,
      ctaDestinationUrl: result.destinationUrl,
      ctaId: result.ctaId,
      destinationId: result.destinationId,
      auditTrail: [
        ...priorTrail,
        {
          timestamp: nowIso(),
          status: 'CTA_ROUTED',
          actor: params.actorName ?? 'Agent 8 — CTA + Funnel Routing',
          note: `${result.ctaText} → ${result.destinationUrl}`,
        },
      ],
    };
  }

  async assignRoutingToContentAsset(
    contentAssetId: string,
    input: AssignRoutingInput,
    actor?: RoutingActor,
    options?: {
      auditActor?: string;
      auditNotePrefix?: string;
      skipPostApproveGovernance?: boolean;
    },
  ): Promise<AssignRoutingResultDto> {
    const asset = await prisma.contentAsset.findUnique({
      where: { id: contentAssetId },
      include: {
        topic: { select: { id: true, status: true, controlState: true, topicTitle: true } },
        cta: { select: { id: true, ctaText: true, destinationId: true, trackingCode: true } },
      },
    });
    if (!asset) throw new NotFoundError('Content asset not found');

    const destination = await prisma.destination.findUnique({ where: { id: input.destinationId } });
    if (!destination) throw new NotFoundError('Destination not found');
    assertDestinationAssignable(destination.destinationStatus);

    const routingChanged =
      asset.destinationId !== input.destinationId ||
      asset.cta?.ctaText !== input.ctaText ||
      asset.cta?.destinationId !== input.destinationId;

    const trackingCode =
      asset.cta?.trackingCode && !routingChanged
        ? asset.cta.trackingCode
        : buildTrackingCode(asset.topic.topicTitle);

    const warnings: string[] = [];
    const wp = await approvalCenterRepository.getWorkPacketData(contentAssetId);
    const funnel = wp?.contentStrategy?.funnelStage?.toUpperCase() ?? '';
    if (funnel === 'EDUCATION' && input.ctaType === CtaType.BOOK_CONSULTATION) {
      warnings.push(
        'Education-stage content typically uses a softer CTA — hard-sell consultation may reduce trust.',
      );
    }

    let cta = await prisma.cta.findFirst({
      where: {
        destinationId: input.destinationId,
        ctaText: input.ctaText,
        ctaType: input.ctaType,
      },
    });

    if (!cta) {
      cta = await prisma.cta.create({
        data: {
          ctaText: input.ctaText,
          ctaType: input.ctaType,
          destinationId: input.destinationId,
          trackingCode,
          riskLevel: asset.riskLevel ?? RiskLevel.LOW,
          approvalRequired: true,
        },
      });
    } else if (!cta.trackingCode) {
      cta = await prisma.cta.update({
        where: { id: cta.id },
        data: { trackingCode },
      });
    }

    await prisma.contentAsset.update({
      where: { id: contentAssetId },
      data: { ctaId: cta.id, destinationId: input.destinationId },
    });

    await prisma.platformPack.updateMany({
      where: { contentId: contentAssetId },
      data: { ctaId: cta.id, destinationId: input.destinationId },
    });

    if (wp) {
      const auditActor = options?.auditActor ?? actor?.name ?? 'Routing Center';
      const note = `${options?.auditNotePrefix ? `${options.auditNotePrefix}: ` : ''}${input.ctaText} → ${destination.destinationUrl}`;
      const updatedWp = appendAudit(
        {
          ...wp,
          ctaLabel: input.ctaText,
          ctaDestinationUrl: destination.destinationUrl,
          modifiedAfterApproval:
            asset.topic.status === ContentLifecycleState.APPROVED && routingChanged
              ? true
              : wp.modifiedAfterApproval,
        },
        'CTA_ROUTED',
        auditActor,
        note,
      );
      await approvalCenterRepository.updateWorkPacketData(contentAssetId, updatedWp);
    }

    if (
      routingChanged &&
      !options?.skipPostApproveGovernance &&
      asset.topic.status === ContentLifecycleState.APPROVED
    ) {
      await this.resetApprovalAfterRoutingChange(asset.topicId, contentAssetId, actor);
    }

    return {
      contentAssetId,
      ctaId: cta.id,
      destinationId: input.destinationId,
      ctaText: input.ctaText,
      destinationUrl: destination.destinationUrl,
      trackingCode: cta.trackingCode,
      warnings,
    };
  }

  private async resetApprovalAfterRoutingChange(
    topicId: string,
    contentAssetId: string,
    actor?: RoutingActor,
  ): Promise<void> {
    const latestApproval = await prisma.approvalRecord.findFirst({
      where: { contentId: contentAssetId },
      orderBy: { createdAt: 'desc' },
    });

    if (latestApproval?.approvalStatus === ApprovalStatus.APPROVED) {
      await prisma.approvalRecord.update({
        where: { id: latestApproval.id },
        data: {
          approvalStatus: ApprovalStatus.PENDING,
          approverUserId: null,
          approvedVersion: null,
          approvedAt: null,
          approvalNotes: 'CTA routing changed after approval — re-approval required',
        },
      });
    }

    const topic = await prisma.topic.findUnique({ where: { id: topicId } });
    if (topic && !topic.controlState && actor) {
      await contentLifecycleService.enterControlState({
        topicId,
        controlState: ContentLifecycleControlState.HOLD,
        actor: {
          type: TransitionActorType.USER,
          userId: actor.userId,
          permissionLevel: actor.permissionLevel,
        },
        reason: 'CTA routing changed after approval',
      });
    }
  }

  async repairStaleContentCtaRouting(): Promise<{ destinations: number; assets: number }> {
    const blogUrl = resolveBlogCtaUrl();
    const webinarUrl = resolveWebinarCtaUrl();
    let destinations = 0;
    let assets = 0;

    const staleDestinations = await prisma.destination.findMany({
      where: { destinationUrl: { contains: 'book-tax-review' } },
    });

    for (const destination of staleDestinations) {
      const destinationUrl =
        destination.destinationType === DestinationType.WEBINAR ? webinarUrl : blogUrl;
      await prisma.destination.update({
        where: { id: destination.id },
        data: { destinationUrl },
      });
      destinations += 1;
    }

    const contentAssets = await prisma.contentAsset.findMany({
      where: { archivedFlag: false, workPacketId: { not: null } },
      include: { topic: { select: { topicTitle: true } } },
    });

    for (const asset of contentAssets) {
      const wp = await approvalCenterRepository.getWorkPacketData(asset.id);
      const storedUrl = wp?.ctaDestinationUrl ?? '';
      if (!shouldNormalizeCtaDestinationUrl(asset.contentType, storedUrl)) continue;

      await this.assignDefaultRouting({
        contentAssetId: asset.id,
        funnelStage: wp?.contentStrategy?.funnelStage ?? 'EDUCATION',
        topicTitle: asset.topic.topicTitle,
        contentType: asset.contentType,
        auditTrail: wp?.auditTrail,
      });
      assets += 1;
    }

    return { destinations, assets };
  }
}

export const ctaRoutingService = new CtaRoutingService();
