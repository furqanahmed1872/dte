import { prisma } from '../../../lib/prisma';
import type { Prisma } from '@prisma/client';
import type { SourceListQuery } from '../models/source-intelligence.schema';
import { RegistryApprovalState } from '../models/enums';
import type {
  SourceIntelligenceRowDto,
  SourceRegistryPanelDto,
} from '../models/source-intelligence.types';
import { sourceFetchLogRepository } from './source-fetch-log.repository';

const sourceSelect = {
  id: true,
  businessKey: true,
  sourceName: true,
  sourceType: true,
  sourceReliabilityLevel: true,
  freshnessStatus: true,
  jurisdictionScope: true,
  sourceTier: true,
  approvalState: true,
  riskLevel: true,
  primaryUrl: true,
  sourceUrl: true,
  permittedUse: true,
  prohibitedUse: true,
  lastCheckedAt: true,
  sourceSummary: true,
} satisfies Prisma.SourceSelect;

function toRow(source: Prisma.SourceGetPayload<{ select: typeof sourceSelect }>): SourceIntelligenceRowDto {
  const tier = source.sourceTier ?? '';
  const riskNote =
    source.riskLevel === 'HIGH' || source.riskLevel === 'CRITICAL'
      ? 'High-risk source — CPA review required'
      : tier === 'T5' || tier === 'T6'
        ? 'Topic/framing only — cannot govern tax conclusions'
        : undefined;

  return {
    id: source.id,
    businessKey: source.businessKey ?? undefined,
    sourceName: source.sourceName,
    sourceType: source.sourceType,
    reliability: source.sourceReliabilityLevel,
    freshness: source.freshnessStatus ?? 'NOT_APPLICABLE',
    jurisdiction: source.jurisdictionScope ?? 'NOT_APPLICABLE',
    sourceTier: source.sourceTier ?? undefined,
    approvalState: source.approvalState ?? undefined,
    claimSupport: source.permittedUse ?? source.sourceSummary ?? 'Registered approved source',
    riskNote,
  };
}

export class SourceIntelligenceRepository {
  async countApprovedSources(): Promise<number> {
    return prisma.source.count({ where: { approvalState: 'APPROVED' } });
  }

  async countNotApprovedSources(): Promise<number> {
    return prisma.source.count({
      where: {
        OR: [
          { approvalState: { not: 'APPROVED' } },
          { approvalState: null },
        ],
      },
    });
  }

  async countRegistrySources(): Promise<number> {
    return prisma.source.count({ where: { businessKey: { startsWith: 'ASR-' } } });
  }

  async countStaleSources(): Promise<number> {
    return prisma.source.count({
      where: { freshnessStatus: { in: ['STALE', 'REVIEW_REQUIRED', 'AGING'] } },
    });
  }

  async countTopicCandidates(): Promise<number> {
    return prisma.topic.count({
      where: { status: { in: ['NEW', 'INTAKE', 'RESEARCH_NEEDED', 'APPROVAL_PENDING'] } },
    });
  }

  async countUnsupportedClaims(): Promise<number> {
    return prisma.citationRecord.count({ where: { supportSufficiency: 'UNSUPPORTED' } });
  }

  async countHighRiskClaims(): Promise<number> {
    return prisma.citationRecord.count({
      where: { supportSufficiency: { in: ['UNSUPPORTED', 'REQUIRES_REWRITE', 'PARTIALLY_SUPPORTED'] } },
    });
  }

  async countApprovalQueue(): Promise<number> {
    const topics = await prisma.topic.count({ where: { status: 'APPROVAL_PENDING' } });
    const sources = await prisma.source.count({ where: { approvalState: 'PENDING_APPROVAL' } });
    return topics + sources;
  }

  async countPublishedAssets(): Promise<number> {
    return prisma.platformPack.count({ where: { publishStatus: 'PUBLISHED' } });
  }

  async countGesRelianceWarnings(): Promise<number> {
    const stale = await this.countStaleSources();
    const unsupported = await this.countUnsupportedClaims();
    return stale + unsupported;
  }

  async countTierDistribution(): Promise<number> {
    return prisma.source.count({ where: { sourceTier: { not: null } } });
  }

  async countRuntimePacketAudit(): Promise<number> {
    const fetches = await prisma.sourceFetchLog.count();
    const errors = await prisma.errorEventLog.count({ where: { recoveryStatus: { not: 'RESOLVED' } } });
    return fetches + errors;
  }

  async getPanels(): Promise<SourceRegistryPanelDto[]> {
    const [
      approved,
      notApproved,
      registryTotal,
      stale,
      topics,
      unsupported,
      highRisk,
      approvalQueue,
      published,
      gesWarnings,
      tierDist,
      runtimeAudit,
      fetchLogCount,
      unresolvedErrors,
    ] = await Promise.all([
      this.countApprovedSources(),
      this.countNotApprovedSources(),
      this.countRegistrySources(),
      this.countStaleSources(),
      this.countTopicCandidates(),
      this.countUnsupportedClaims(),
      this.countHighRiskClaims(),
      this.countApprovalQueue(),
      this.countPublishedAssets(),
      this.countGesRelianceWarnings(),
      this.countTierDistribution(),
      this.countRuntimePacketAudit(),
      prisma.sourceFetchLog.count(),
      prisma.errorEventLog.count({ where: { recoveryStatus: { not: 'RESOLVED' } } }),
    ]);

    return [
      {
        id: 'approved-sources',
        title: 'Approved for use',
        count: approved,
        description: 'Sources approved for registry use. Click to filter the table.',
        breakdown: [
          { label: 'Approved', count: approved, filterKey: 'approved' },
          { label: 'Not approved', count: notApproved, filterKey: 'not-approved' },
          { label: 'Total registry', count: registryTotal, filterKey: 'all' },
        ],
        action: 'filter-table',
      },
      {
        id: 'source-freshness',
        title: 'Source Freshness',
        count: stale,
        description: 'Sources with stale, aging, or review-required URLs. Click to filter.',
        severity: stale > 0 ? 'warning' : 'default',
        breakdown: [{ label: 'Needs review', count: stale, filterKey: 'stale' }],
        action: 'filter-table',
      },
      {
        id: 'topic-candidates',
        title: 'Topic Candidates',
        count: topics,
        description: 'Topics in intake / research / approval pending',
      },
      {
        id: 'unsupported-claims',
        title: 'Unsupported Claims',
        count: unsupported,
        description: 'Citations marked UNSUPPORTED',
        severity: unsupported > 0 ? 'danger' : 'default',
      },
      {
        id: 'high-risk-claims',
        title: 'High-Risk Claims',
        count: highRisk,
        description: 'Citations needing review or rewrite',
        severity: highRisk > 0 ? 'warning' : 'default',
      },
      {
        id: 'approval-queue',
        title: 'Approval Queue',
        count: approvalQueue,
        description: 'Sources and topics awaiting approval. Click to filter pending sources.',
        severity: approvalQueue > 0 ? 'warning' : 'default',
        breakdown: [{ label: 'Pending items', count: approvalQueue, filterKey: 'approval-queue' }],
        action: 'filter-table',
      },
      {
        id: 'published-assets',
        title: 'Published Assets',
        count: published,
        description: 'Live platform packs',
      },
      {
        id: 'ges-reliance-warnings',
        title: 'GES Reliance Warnings',
        count: gesWarnings,
        description: 'Stale sources plus unsupported citations that may affect GES reliance.',
        severity: gesWarnings > 0 ? 'warning' : 'default',
        breakdown: [
          { label: 'Stale sources', count: stale, filterKey: 'stale' },
          { label: 'Unsupported citations', count: unsupported, filterKey: 'ges-citations' },
        ],
        action: 'filter-table',
      },
      {
        id: 'source-tier-distribution',
        title: 'Source Tier Distribution',
        count: tierDist,
        description: 'Classified sources across 8 registry tiers (T0 through T7)',
      },
      {
        id: 'runtime-packet-audit',
        title: 'Runtime Packet Audit',
        count: runtimeAudit,
        description: 'Agent fetch logs and unresolved runtime errors. Click to view details.',
        severity: runtimeAudit > 0 ? 'warning' : 'default',
        breakdown: [
          { label: 'Fetch logs', count: fetchLogCount, filterKey: 'runtime-audit' },
          { label: 'Unresolved errors', count: unresolvedErrors, filterKey: 'runtime-audit' },
        ],
        action: 'open-audit-sheet',
      },
    ];
  }

  async getRuntimeAudit() {
    const [fetchLogs, errors, fetchLogCount, unresolvedErrors] = await Promise.all([
      sourceFetchLogRepository.listRecent(50),
      prisma.errorEventLog.findMany({
        where: { recoveryStatus: { not: 'RESOLVED' } },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          errorType: true,
          errorMessage: true,
          recoveryStatus: true,
          createdAt: true,
        },
      }),
      prisma.sourceFetchLog.count(),
      prisma.errorEventLog.count({ where: { recoveryStatus: { not: 'RESOLVED' } } }),
    ]);

    return {
      fetchLogs,
      errors: errors.map((e) => ({
        id: e.id,
        eventType: e.errorType,
        severity: e.recoveryStatus,
        recoveryStatus: e.recoveryStatus,
        message: e.errorMessage,
        createdAt: e.createdAt.toISOString(),
      })),
      breakdown: { fetchLogs: fetchLogCount, unresolvedErrors },
    };
  }

  async listSources(query: SourceListQuery): Promise<SourceIntelligenceRowDto[]> {
    const where: Prisma.SourceWhereInput = {};
    if (query.tier) where.sourceTier = query.tier;
    if (query.approvalState) where.approvalState = query.approvalState;
    if (query.freshness) where.freshnessStatus = query.freshness;
    if (query.search) {
      where.OR = [
        { sourceName: { contains: query.search, mode: 'insensitive' } },
        { businessKey: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const rows = await prisma.source.findMany({
      where,
      select: sourceSelect,
      orderBy: [{ sourceTier: 'asc' }, { sourceName: 'asc' }],
      take: query.limit,
      skip: query.offset,
    });
    return rows.map(toRow);
  }

  async getSourceById(id: string) {
    return prisma.source.findUnique({
      where: { id },
      select: {
        ...sourceSelect,
        fetchLogs: {
          orderBy: { fetchedAt: 'desc' },
          take: 10,
          select: {
            id: true,
            topicId: true,
            businessKey: true,
            fetchUrl: true,
            contentType: true,
            excerptText: true,
            fetchStatus: true,
            fetchedAt: true,
            httpStatus: true,
          },
        },
        authoritySource: { select: { id: true, businessKey: true } },
      },
    });
  }

  async nextAsrBusinessKey(tier: string): Promise<string> {
    const tierNum = tier.replace('T', '');
    const prefix = `ASR-T${tierNum}-`;
    const latest = await prisma.source.findFirst({
      where: { businessKey: { startsWith: prefix } },
      orderBy: { businessKey: 'desc' },
      select: { businessKey: true },
    });
    const nextNum = latest?.businessKey
      ? Number(latest.businessKey.split('-').pop()) + 1
      : 1;
    return `${prefix}${String(nextNum).padStart(3, '0')}`;
  }

  async createIntakeSource(data: Prisma.SourceCreateInput) {
    return prisma.source.create({ data, select: sourceSelect });
  }

  async updateSource(id: string, data: {
    sourceName?: string;
    sourceTier?: string;
    primaryUrl?: string;
    sourceClassification?: string;
    jurisdictionScope?: string;
    domainUse?: string;
    permittedUse?: string;
    prohibitedUse?: string;
    riskLevel?: string;
    approvalState?: string;
    sourceReliabilityLevel?: string;
  }) {
    const existing = await prisma.source.findUnique({ where: { id } });
    if (!existing) return null;

    const tierNum = data.sourceTier ? Number(data.sourceTier.replace('T', '')) : null;
    const reliability =
      tierNum !== null ? (tierNum <= 2 ? 'PRIMARY' : 'HIGH') : undefined;

    return prisma.$transaction(async (tx) => {
      const row = await tx.source.update({
        where: { id },
        data: {
          ...(data.sourceName !== undefined ? { sourceName: data.sourceName } : {}),
          ...(data.sourceTier !== undefined ? { sourceTier: data.sourceTier } : {}),
          ...(data.primaryUrl !== undefined
            ? { primaryUrl: data.primaryUrl, sourceUrl: data.primaryUrl }
            : {}),
          ...(data.sourceClassification !== undefined
            ? { sourceClassification: data.sourceClassification }
            : {}),
          ...(data.jurisdictionScope !== undefined
            ? { jurisdictionScope: data.jurisdictionScope }
            : {}),
          ...(data.domainUse !== undefined ? { domainUse: data.domainUse } : {}),
          ...(data.permittedUse !== undefined ? { permittedUse: data.permittedUse } : {}),
          ...(data.prohibitedUse !== undefined ? { prohibitedUse: data.prohibitedUse } : {}),
          ...(data.riskLevel !== undefined ? { riskLevel: data.riskLevel } : {}),
          ...(data.approvalState !== undefined ? { approvalState: data.approvalState } : {}),
          ...(reliability !== undefined ? { sourceReliabilityLevel: reliability } : {}),
          lastReviewedAt: new Date(),
        },
        select: sourceSelect,
      });

      if (data.approvalState !== undefined) {
        const authority = await tx.authoritySource.findUnique({ where: { sourceId: id } });
        if (authority) {
          await tx.authoritySource.update({
            where: { sourceId: id },
            data: { approvalState: data.approvalState },
          });
        }
      }

      return row;
    });
  }

  async retireSource(sourceId: string, userId: string, reason?: string) {
    return this.updateSourceApproval(
      sourceId,
      RegistryApprovalState.RETIRED,
      userId,
      reason ?? 'Retired from registry settings',
    );
  }

  async updateSourceApproval(sourceId: string, toState: string, userId: string, reason?: string) {
    const source = await prisma.source.findUnique({ where: { id: sourceId } });
    if (!source) return null;

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.source.update({
        where: { id: sourceId },
        data: { approvalState: toState, lastReviewedAt: new Date() },
        select: sourceSelect,
      });
      await tx.sourceApprovalAudit.create({
        data: {
          sourceId,
          userId,
          fromState: source.approvalState ?? 'PROPOSED',
          toState,
          reason,
        },
      });
      const authority = await tx.authoritySource.findUnique({ where: { sourceId } });
      if (authority) {
        await tx.authoritySource.update({
          where: { sourceId },
          data: { approvalState: toState },
        });
      }
      return row;
    });

    return updated;
  }

  async createTopicIntake(data: {
    topicTitle: string;
    topicSummary?: string;
    topicType?: string;
    createdById?: string;
    topicCategories: string[];
    intakeClassificationStatus: string;
    classificationReason?: string;
    categoryConfidence?: number;
  }) {
    return prisma.topic.create({
      data: {
        topicTitle: data.topicTitle,
        topicSummary: data.topicSummary,
        topicType: data.topicType ?? 'BLOG',
        topicCategories: data.topicCategories,
        intakeClassificationStatus: data.intakeClassificationStatus,
        classificationReason: data.classificationReason,
        categoryConfidence: data.categoryConfidence,
        status: 'INTAKE',
        createdById: data.createdById,
      },
    });
  }

  async deleteTopic(topicId: string) {
    const { deleteTopicWithDependents } = await import('../services/topic-delete.service');
    return deleteTopicWithDependents(topicId);
  }

  async createTopicFromSource(data: {
    topicTitle: string;
    topicType: string;
    topicSummary?: string;
    sourceId: string;
    sourceUrl?: string | null;
    createdById?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const topic = await tx.topic.create({
        data: {
          topicTitle: data.topicTitle,
          topicType: data.topicType,
          topicSummary: data.topicSummary,
          sourceReferenceId: data.sourceId,
          sourceUrl: data.sourceUrl,
          status: 'INTAKE',
          createdById: data.createdById,
        },
      });
      await tx.topicSource.create({
        data: { topicId: topic.id, sourceId: data.sourceId },
      });
      return topic;
    });
  }

  async getTopicSourceLinks(topicId: string) {
    return prisma.topicSource.findMany({
      where: { topicId },
      include: { source: { select: sourceSelect } },
    });
  }

  async listEvidencePackets() {
    return prisma.evidencePacket.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        authoritySourceLinks: { include: { authoritySource: true } },
        citationRecords: true,
      },
    });
  }

  async createEvidencePacket(data: {
    topicId: string;
    authoritySourceIds: string[];
    evidencePacketType: string;
    claimUseBoundary: string;
    reviewerId: string;
    runtimePacketId: string;
    businessKey: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const packet = await tx.evidencePacket.create({
        data: {
          businessKey: data.businessKey,
          runtimePacketId: data.runtimePacketId,
          topicId: data.topicId,
          evidencePacketType: data.evidencePacketType,
          authorityLevelSummary: 'Compiled from approved registry sources',
          confidenceClassification: 'MODERATE',
          jurisdictionScope: 'FEDERAL',
          freshnessStatus: 'CURRENT',
          claimUseBoundary: data.claimUseBoundary,
          workflowState: 'REVIEW_REQUIRED',
          approvalState: 'PENDING_APPROVAL',
          synchronizationState: 'PENDING_SYNC',
          versionReference: 'v1',
          replayMetadata: { createdBy: 'source-intelligence-agent' },
          reviewerReferenceId: data.reviewerId,
        },
      });

      for (const authoritySourceId of data.authoritySourceIds) {
        await tx.evidencePacketAuthoritySource.create({
          data: { evidencePacketId: packet.id, authoritySourceId },
        });
      }

      return packet;
    });
  }

  async createCitation(data: {
    businessKey: string;
    evidencePacketId: string;
    authoritySourceId: string;
    sourceFetchLogId?: string;
    claimId?: string;
    citationType: string;
    supportSufficiency: string;
    sourceExcerptSummary: string;
    reviewerId: string;
  }) {
    return prisma.citationRecord.create({ data: {
      businessKey: data.businessKey,
      evidencePacketId: data.evidencePacketId,
      authoritySourceId: data.authoritySourceId,
      sourceFetchLogId: data.sourceFetchLogId,
      claimId: data.claimId,
      citationType: data.citationType,
      supportSufficiency: data.supportSufficiency,
      sourceExcerptSummary: data.sourceExcerptSummary,
      reviewerReferenceId: data.reviewerId,
    }});
  }

  async getTierCounts(): Promise<Record<string, number>> {
    const groups = await prisma.source.groupBy({
      by: ['sourceTier'],
      _count: { _all: true },
      where: { sourceTier: { not: null } },
    });
    return Object.fromEntries(
      groups.map((g) => [g.sourceTier ?? 'UNKNOWN', g._count._all]),
    );
  }
}

export const sourceIntelligenceRepository = new SourceIntelligenceRepository();
