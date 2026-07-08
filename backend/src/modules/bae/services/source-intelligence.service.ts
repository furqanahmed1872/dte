import { NotFoundError } from '../../../errors/app-error';
import { prisma } from '../../../lib/prisma';
import { runSourceIntelligenceGraph } from '../agents/source-intelligence.graph';
import { runResearchValidationGraph } from '../agents/research-validation.graph';
import { runAuthorityEvidenceGraph } from '../agents/authority-evidence.graph';
import type {
  CreateCitationInput,
  CreateEvidencePacketInput,
  FetchSourcesInput,
  SourceApprovalInput,
  SourceIntakeInput,
  SourceListQuery,
  SourceUpdateInput,
  TopicFromSourceInput,
  TopicIntakeInput,
} from '../models/source-intelligence.schema';
import {
  sourceIntelligenceRepository,
} from '../repositories/source-intelligence.repository';
import { sourceFetchLogRepository } from '../repositories/source-fetch-log.repository';
import { RegistryApprovalState } from '../models/enums';
import { tierGovernanceService } from './tier-governance.service';
import { topicClassificationService } from './topic-classification.service';
import { archiveEvidencePacketsForTopic } from './evidence-packet.service';

export class SourceIntelligenceService {
  constructor(
    private readonly repo = sourceIntelligenceRepository,
    private readonly fetchLogRepo = sourceFetchLogRepository,
  ) {}

  getSourcePanels() {
    return this.repo.getPanels();
  }

  listSourceIntelligence(query: SourceListQuery) {
    return this.repo.listSources({ ...query, limit: query.limit ?? 100 });
  }

  async getSourceDetail(id: string) {
    const source = await this.repo.getSourceById(id);
    if (!source) throw new NotFoundError('Source not found');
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
      claimSupport: source.permittedUse ?? source.sourceSummary ?? '',
      primaryUrl: source.primaryUrl ?? source.sourceUrl,
      permittedUse: source.permittedUse,
      prohibitedUse: source.prohibitedUse,
      lastCheckedAt: source.lastCheckedAt?.toISOString() ?? null,
      recentFetchLogs: source.fetchLogs.map((log) => ({
        id: log.id,
        topicId: log.topicId,
        businessKey: log.businessKey,
        fetchUrl: log.fetchUrl,
        contentType: log.contentType,
        excerptText: log.excerptText,
        fetchStatus: log.fetchStatus,
        fetchedAt: log.fetchedAt.toISOString(),
        httpStatus: log.httpStatus,
      })),
    };
  }

  async intakeSource(input: SourceIntakeInput) {
    const businessKey = await this.repo.nextAsrBusinessKey(input.sourceTier);
    const tierNum = Number(input.sourceTier.replace('T', ''));
    const row = await this.repo.createIntakeSource({
      businessKey,
      sourceName: input.sourceName,
      sourceType: 'OTHER',
      sourceUrl: input.primaryUrl,
      primaryUrl: input.primaryUrl,
      sourceClassification: input.sourceClass,
      sourceReliabilityLevel: tierNum <= 2 ? 'PRIMARY' : 'HIGH',
      sourceTier: input.sourceTier,
      approvalState: RegistryApprovalState.PROPOSED,
      riskLevel: input.riskLevel,
      domainUse: input.domainUse,
      permittedUse: input.permittedUse,
      prohibitedUse: input.prohibitedUse,
      jurisdictionScope: input.jurisdiction,
      freshnessStatus: 'REVIEW_REQUIRED',
    });
    tierGovernanceService.assertTierAssigned(row);
    return row;
  }

  async updateSource(id: string, input: SourceUpdateInput) {
    const existing = await this.repo.getSourceById(id);
    if (!existing) throw new NotFoundError('Source not found');

    const updated = await this.repo.updateSource(id, {
      sourceName: input.sourceName,
      sourceTier: input.sourceTier,
      primaryUrl: input.primaryUrl,
      sourceClassification: input.sourceClass,
      jurisdictionScope: input.jurisdiction,
      domainUse: input.domainUse,
      permittedUse: input.permittedUse,
      prohibitedUse: input.prohibitedUse,
      riskLevel: input.riskLevel,
      approvalState: input.approvalState,
    });
    if (!updated) throw new NotFoundError('Source not found');

    if (input.sourceTier) {
      tierGovernanceService.assertTierAssigned(updated);
    }
    return updated;
  }

  async retireSource(sourceId: string, userId: string, reason?: string) {
    const updated = await this.repo.retireSource(sourceId, userId, reason);
    if (!updated) throw new NotFoundError('Source not found');
    return updated;
  }

  async updateApproval(sourceId: string, userId: string, input: SourceApprovalInput) {
    const updated = await this.repo.updateSourceApproval(
      sourceId,
      input.toState,
      userId,
      input.reason,
    );
    if (!updated) throw new NotFoundError('Source not found');
    return updated;
  }

  async createTopicIntake(input: TopicIntakeInput, createdById?: string) {
    const classification = await topicClassificationService.classifyAtIntake(
      input.topicTitle,
      input.topicSummary,
    );

    return this.repo.createTopicIntake({
      topicTitle: input.topicTitle,
      topicSummary: input.topicSummary,
      topicType: input.contentFormat,
      createdById,
      topicCategories: classification.categories,
      intakeClassificationStatus: classification.status,
      classificationReason: classification.reason,
      categoryConfidence: classification.confidence,
    });
  }

  async deleteTopic(topicId: string) {
    const deleted = await this.repo.deleteTopic(topicId);
    if (!deleted) throw new NotFoundError('Topic not found');
    return { id: topicId, deleted: true };
  }

  async createTopicFromSource(input: TopicFromSourceInput, createdById?: string) {
    const source = await prisma.source.findUnique({ where: { id: input.sourceId } });
    if (!source) throw new NotFoundError('Source not found');
    tierGovernanceService.assertRegisteredSource(source);
    tierGovernanceService.assertEligibleForBlogIntake(source);
    return this.repo.createTopicFromSource({
      topicTitle: input.topicTitle,
      topicType: input.topicType,
      topicSummary: input.topicSummary,
      sourceId: input.sourceId,
      sourceUrl: source.primaryUrl ?? source.sourceUrl,
      createdById,
    });
  }

  async fetchSourcesForTopic(topicId: string, reviewerId: string, input?: FetchSourcesInput) {
    const forceLiveFetch = input?.refetchSources !== false;
    if (forceLiveFetch) {
      await archiveEvidencePacketsForTopic(topicId);
    }
    return runSourceIntelligenceGraph(topicId, reviewerId, { forceLiveFetch });
  }

  getTopicFetchLogs(topicId: string) {
    return this.fetchLogRepo.findByTopic(topicId);
  }

  listEvidencePackets() {
    return this.repo.listEvidencePackets();
  }

  async createEvidencePacket(input: CreateEvidencePacketInput, reviewerId: string) {
    return this.repo.createEvidencePacket({
      topicId: input.topicId,
      authoritySourceIds: input.authoritySourceIds,
      evidencePacketType: input.evidencePacketType,
      claimUseBoundary: input.claimUseBoundary,
      reviewerId,
      runtimePacketId: `RTP-${Date.now()}`,
      businessKey: `EP-${Date.now()}`,
    });
  }

  async createCitation(input: CreateCitationInput, reviewerId: string) {
    const authority = await prisma.authoritySource.findUnique({
      where: { id: input.authoritySourceId },
      include: { source: true },
    });
    if (!authority) throw new NotFoundError('Authority source not found');

    tierGovernanceService.validateBeforeCitation(
      authority.source,
      {
        authoritySourceId: input.authoritySourceId,
        supportSufficiency: input.supportSufficiency,
        sourceExcerptSummary: input.sourceExcerptSummary,
      },
      { claimType: 'GENERAL' },
    );

    return this.repo.createCitation({
      businessKey: `CIT-${Date.now()}`,
      evidencePacketId: input.evidencePacketId,
      authoritySourceId: input.authoritySourceId,
      sourceFetchLogId: input.sourceFetchLogId,
      claimId: input.claimId,
      citationType: input.citationType,
      supportSufficiency: input.supportSufficiency,
      sourceExcerptSummary: input.sourceExcerptSummary,
      reviewerId,
    });
  }

  validateEvidencePacket(evidencePacketId: string) {
    return runResearchValidationGraph(evidencePacketId);
  }

  checkAuthorityEvidence(evidencePacketId: string) {
    return runAuthorityEvidenceGraph(evidencePacketId);
  }

  getTierDistribution() {
    return this.repo.getTierCounts();
  }

  getRuntimeAudit() {
    return this.repo.getRuntimeAudit();
  }
}

export const sourceIntelligenceService = new SourceIntelligenceService();
