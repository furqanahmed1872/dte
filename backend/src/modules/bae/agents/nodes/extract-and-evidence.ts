import { prisma } from '../../../../lib/prisma';
import { archiveEvidencePacketsForTopic } from '../../services/evidence-packet.service';
import { extractClaimsFromExcerpts } from './claim-extraction';
import type { SourceIntelligenceGraphState } from '../graph-state';

export async function extractClaimsNode(
  state: SourceIntelligenceGraphState,
): Promise<Partial<SourceIntelligenceGraphState>> {
  if (state.status === 'BLOCKED' || !state.excerpts.length) return {};

  const claims = await extractClaimsFromExcerpts(
    state.excerpts.map((e) => ({ businessKey: e.businessKey, sourceName: e.sourceName, text: e.text })),
  );

  return { claims };
}

export async function buildEvidencePacketNode(
  state: SourceIntelligenceGraphState,
): Promise<Partial<SourceIntelligenceGraphState>> {
  if (state.status === 'BLOCKED' || !state.excerpts.length) return {};

  const authorityIds = [
    ...new Set(state.excerpts.map((e) => e.authoritySourceId).filter((id): id is string => Boolean(id))),
  ];

  if (!authorityIds.length) {
    return { status: 'PARTIAL', blockedReason: 'No authority sources linked for excerpts' };
  }

  await archiveEvidencePacketsForTopic(state.topicId);

  const packet = await prisma.evidencePacket.create({
    data: {
      businessKey: `EP-${state.topicId.slice(0, 8)}-${Date.now()}`,
      runtimePacketId: `RTP-${state.topicId.slice(0, 8)}`,
      topicId: state.topicId,
      evidencePacketType: 'TOPIC',
      authorityLevelSummary: 'LangGraph agent — fetch logs + claims',
      confidenceClassification: state.claims.some((c) => c.supportSufficiency === 'UNSUPPORTED')
        ? 'LOW'
        : 'MODERATE',
      jurisdictionScope: 'FEDERAL',
      freshnessStatus: 'CURRENT',
      claimUseBoundary: 'Agent output — CPA review required',
      workflowState: 'REVIEW_REQUIRED',
      approvalState: 'PENDING_APPROVAL',
      synchronizationState: 'PENDING_SYNC',
      versionReference: 'v1',
      replayMetadata: {
        fetchLogIds: state.fetchLogs.map((l) => l.id),
        claimCount: state.claims.length,
        orchestrator: 'langgraph',
        selectedBusinessKeys: state.selectedBusinessKeys ?? [],
        tierBreakdown: state.tierBreakdown ?? {},
      },
      reviewerReferenceId: state.reviewerId,
      authoritySourceLinks: {
        create: authorityIds.map((authoritySourceId) => ({ authoritySourceId })),
      },
    },
  });

  return { evidencePacketId: packet.id };
}

export async function persistCitationsNode(
  state: SourceIntelligenceGraphState,
): Promise<Partial<SourceIntelligenceGraphState>> {
  if (!state.evidencePacketId || state.status === 'BLOCKED') return {};

  const { tierGovernanceService } = await import('../../services/tier-governance.service');

  for (let i = 0; i < state.claims.length; i++) {
    const claim = state.claims[i]!;
    const excerpt = state.excerpts[i % state.excerpts.length]!;
    if (!excerpt.authoritySourceId) continue;

    const source = await prisma.source.findFirst({ where: { businessKey: excerpt.businessKey } });
    if (source) {
      try {
        tierGovernanceService.validateBeforeCitation(
          source,
          {
            authoritySourceId: excerpt.authoritySourceId,
            supportSufficiency: claim.supportSufficiency,
            sourceExcerptSummary: claim.excerpt,
          },
          { claimType: 'TOPIC_CANDIDATE' },
        );
      } catch {
        continue;
      }
    }

    await prisma.citationRecord.create({
      data: {
        businessKey: `CIT-${state.evidencePacketId.slice(0, 8)}-${i + 1}`,
        evidencePacketId: state.evidencePacketId,
        authoritySourceId: excerpt.authoritySourceId,
        sourceFetchLogId: excerpt.fetchLogId,
        claimId: claim.claimId,
        citationType: 'DIRECT_SUPPORT',
        supportSufficiency: claim.supportSufficiency,
        sourceExcerptSummary: claim.excerpt,
        reviewerReferenceId: state.reviewerId,
      },
    });
  }

  return {};
}
