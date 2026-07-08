import { prisma } from '../../../../lib/prisma';
import { getActiveEvidencePacket } from '../../services/evidence-packet.service';
import { gatesEvaluationService } from '../../services/gates-evaluation.service';
import { isUsableExcerpt, excerptForLlmPrompt, cleanExcerptText } from '../../utils/excerpt';
import { computeDraftLengthProfile } from '../../utils/draft-length-target';
import type { ContentGenerationGraphState } from '../content-generation.graph';

export type SourceExcerptForDraft = {
  sourceRef: string;
  fetchLogId: string;
  sourceName: string;
  businessKey: string;
  website: string;
  pageUrl: string;
  text: string;
  fullText: string;
  pageTitle: string | null;
};

function siteHostname(url: string | null | undefined): string | null {
  if (!url?.trim()) return null;
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return null;
  }
}

export async function loadContentContextNode(
  state: ContentGenerationGraphState,
): Promise<Partial<ContentGenerationGraphState>> {
  const topic = await prisma.topic.findUnique({ where: { id: state.topicId } });
  if (!topic) {
    return { status: 'BLOCKED', blockedReason: 'Topic not found' };
  }

  const evidencePacket = await getActiveEvidencePacket(state.topicId);

  if (!evidencePacket) {
    return { status: 'BLOCKED', blockedReason: 'No evidence packet — run source fetch first' };
  }

  const sources = evidencePacket.authoritySourceLinks
    .map((l) => l.authoritySource.source)
    .filter((s): s is NonNullable<typeof s> => s != null);

  const sourceIds = sources.map((s) => s.id);

  const fetchLogs = await prisma.sourceFetchLog.findMany({
    where: {
      topicId: state.topicId,
      ...(sourceIds.length ? { sourceId: { in: sourceIds } } : {}),
    },
    orderBy: { fetchedAt: 'desc' },
    take: 40,
  });

  const sourceExcerpts: SourceExcerptForDraft[] = [];
  const seenSourceIds = new Set<string>();

  for (const source of sources) {
    if (seenSourceIds.has(source.id)) continue;
    const log = fetchLogs.find(
      (l) => l.sourceId === source.id && isUsableExcerpt(l.excerptText, l.fetchUrl),
    );
    if (!log?.excerptText) continue;
    const fullText = cleanExcerptText(log.excerptText);
    if (!fullText) continue;
    seenSourceIds.add(source.id);
    const sourceRef = `S${sourceExcerpts.length + 1}`;
    const rawPayload = log.rawPayload as { title?: string; h1?: string[] } | null;
    const pageTitle = rawPayload?.title ?? rawPayload?.h1?.[0] ?? null;
    sourceExcerpts.push({
      sourceRef,
      fetchLogId: log.id,
      sourceName: source.sourceName,
      businessKey: source.businessKey ?? 'UNKNOWN',
      website: siteHostname(source.primaryUrl ?? source.sourceUrl) ?? source.sourceName,
      pageUrl: log.fetchUrl ?? source.primaryUrl ?? source.sourceUrl ?? '',
      text: '',
      fullText,
      pageTitle,
    });
  }

  const totalExcerptChars = sourceExcerpts.reduce((n, e) => n + e.fullText.length, 0);
  const draftLengthProfile = computeDraftLengthProfile({
    topicTitle: topic.topicTitle,
    topicSummary: topic.topicSummary,
    suggestedAngle: topic.suggestedAngle,
    topicType: topic.topicType,
    topicCategories: topic.topicCategories ?? [],
    sourceCount: sourceExcerpts.length,
    totalExcerptChars,
    avgExcerptChars: sourceExcerpts.length
      ? Math.round(totalExcerptChars / sourceExcerpts.length)
      : 0,
  });

  if (draftLengthProfile.insufficientEvidence) {
    return {
      status: 'BLOCKED',
      blockedReason: draftLengthProfile.evidenceNote ?? 'Insufficient source evidence for this topic depth',
      evidencePacketId: evidencePacket.id,
    };
  }

  const excerptChars = draftLengthProfile.excerptPromptChars;
  for (const excerpt of sourceExcerpts) {
    const log = fetchLogs.find((l) => l.id === excerpt.fetchLogId);
    excerpt.text = excerptForLlmPrompt(excerpt.fullText, excerptChars, log?.fetchUrl);
  }

  const usableExcerpts = sourceExcerpts.filter((e) => e.text.trim());
  if (!usableExcerpts.length) {
    return {
      status: 'BLOCKED',
      blockedReason:
        'No usable source excerpts for this topic — retry Create draft to fetch different sources.',
      evidencePacketId: evidencePacket.id,
    };
  }

  const gateFailures = gatesEvaluationService.evaluateAll({
    sources: sources.map((s) => ({
      businessKey: s.businessKey,
      sourceTier: s.sourceTier,
      approvalState: s.approvalState,
      freshnessStatus: s.freshnessStatus,
      primaryUrl: s.primaryUrl,
      sourceUrl: s.sourceUrl,
    })),
    fetchLogs: fetchLogs.map((l) => ({
      id: l.id,
      topicId: l.topicId,
      businessKey: l.businessKey,
      fetchUrl: l.fetchUrl,
      contentType: l.contentType,
      excerptText: l.excerptText,
      fetchStatus: l.fetchStatus,
      fetchedAt: l.fetchedAt.toISOString(),
      httpStatus: l.httpStatus,
    })),
    excerptCount: usableExcerpts.length,
    claims: evidencePacket.citationRecords.map((c) => ({
      claimId: c.claimId ?? c.businessKey,
      claimText: c.sourceExcerptSummary ?? c.claimId,
      excerpt: c.sourceExcerptSummary ?? '',
      supportSufficiency: c.supportSufficiency,
    })),
  });

  if (gateFailures.length) {
    return {
      status: 'BLOCKED',
      blockedReason: gateFailures.join('; '),
      evidencePacketId: evidencePacket.id,
      gateFailures,
    };
  }

  const existingAsset = await prisma.contentAsset.findFirst({
    where: { topicId: state.topicId, archivedFlag: false },
    orderBy: { versionNumber: 'desc' },
  });

  return {
    topicTitle: topic.topicTitle,
    topicType: topic.topicType,
    topicSummary: topic.topicSummary,
    draftLengthProfile,
    suggestedAngle: topic.suggestedAngle,
    targetAudience: topic.targetAudience,
    topicStatus: topic.status,
    topicCategories: topic.topicCategories ?? [],
    evidencePacketId: evidencePacket.id,
    citations: evidencePacket.citationRecords,
    sourceExcerpts: usableExcerpts,
    selectedSourceNames: usableExcerpts.map((e) => e.sourceName),
    existingAssetId: existingAsset?.id,
    versionNumber: existingAsset?.versionNumber ?? 0,
    previousBody: existingAsset?.contentBody ?? undefined,
    gateFailures: [],
  };
}
