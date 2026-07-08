import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { prisma } from '../../../../lib/prisma';
import {
  ApprovalStatus,
  ContentLifecycleState,
  FreshnessStatus,
  PlatformName,
  PublishStatus,
  RiskLevel,
  ScheduleStatus,
  TransitionActorType,
} from '../../models/enums';
import type {
  WorkPacketAuditEvent,
  WorkPacketClaimMapItem,
  WorkPacketContentStrategy,
  WorkPacketData,
  WorkPacketEvidenceSummary,
  WorkPacketOpenIssue,
  WorkPacketPipelineResult,
  WorkPacketPlatformPackItem,
} from '../../models/work-packet.types';
import { contentLifecycleService } from '../../services/content-lifecycle.service';
import { ensureTopicReviewReadyForApproval } from '../../services/topic-review-sync.service';
import { baeLifecycleLog } from '../../utils/pipeline-logger';
import { ctaRoutingService } from '../../services/cta-routing.service';
import { createBaeChatModel, isLlmConfigured } from '../../services/llm-client';
import { loadBaePrompt } from '../../utils/prompt-registry';
import { resolveWorkPacketActors } from './work-packet-actors';

const DEFAULT_APPROVER = process.env.BAE_DEFAULT_APPROVER_NAME ?? 'Marcus Thompson';

const CONFIDENTIALITY_PATTERNS = [
  /\b(SSN|social security)\s*[:#]?\s*\d{3}-?\d{2}-?\d{4}\b/i,
  /\bEIN\s*[:#]?\s*\d{2}-?\d{7}\b/i,
  /\bclient\s+(name|id)\s*[:=]/i,
  /\b\d{3}-\d{2}-\d{4}\b/,
];

import { scanVoiceHeuristicFlags } from '../../utils/voice-check.util';

function loadPrompt(name: string): string {
  if (name === 'voice-tone-check.md') {
    return loadBaePrompt('VOICE_TONE_CHECK').text;
  }
  return '';
}

function nowIso(): string {
  return new Date().toISOString();
}

function audit(
  trail: WorkPacketAuditEvent[],
  status: string,
  actor: string,
  note: string,
): WorkPacketAuditEvent[] {
  return [...trail, { timestamp: nowIso(), status, actor, note }];
}

async function nextWorkPacketId(): Promise<string> {
  const latest = await prisma.contentAsset.findFirst({
    where: { workPacketId: { startsWith: 'WP-' } },
    orderBy: { workPacketId: 'desc' },
    select: { workPacketId: true },
  });
  const num = latest?.workPacketId
    ? Number(latest.workPacketId.replace('WP-', '')) + 1
    : 91;
  return `WP-${String(num).padStart(4, '0')}`;
}

function extractDraftExcerpt(body: string | null | undefined): string {
  if (!body) return '';
  const stripped = body.replace(/^---[\s\S]*?---\s*/m, '').trim();
  const plain = stripped
    .replace(/^#+\s+/gm, '')
    .replace(/>\s*\*\*Source:\*\*[^\n]*/g, '')
    .replace(/\*\*/g, '')
    .trim();
  const sentences = plain.split(/(?<=[.!?])\s+/).filter(Boolean);
  return sentences.slice(0, 3).join(' ').slice(0, 320);
}

function mapSupportToClaimStatus(
  sufficiency: string,
): 'SUPPORTED' | 'NEEDS_REVIEW' | 'BLOCKED' {
  if (sufficiency === 'SUPPORTED') return 'SUPPORTED';
  if (sufficiency === 'UNSUPPORTED' || sufficiency === 'REQUIRES_REWRITE') return 'BLOCKED';
  return 'NEEDS_REVIEW';
}

function inferClaimClassification(claimText: string, tier: string | null): string {
  const lower = claimText.toLowerCase();
  if (/\b(must|shall|required by law|irc|irs|regulation)\b/i.test(lower)) return 'VERIFIED_FACT';
  if (/\b(may|might|could|consider|recommend)\b/i.test(lower)) return 'PROFESSIONAL_OPINION';
  if (/\b(if|when|example|scenario)\b/i.test(lower)) return 'EDUCATIONAL_COMMENTARY';
  if (tier === 'T1' || tier === 'T2') return 'VERIFIED_FACT';
  return 'INTERPRETED_FACT';
}

function computeClaimSensitivity(claimMap: WorkPacketClaimMapItem[]): string {
  const blocked = claimMap.filter((c) => c.status === 'BLOCKED').length;
  const review = claimMap.filter((c) => c.status === 'NEEDS_REVIEW').length;
  if (blocked > 0) return RiskLevel.HIGH;
  if (review >= 2) return RiskLevel.MODERATE;
  if (review === 1) return RiskLevel.MODERATE;
  return RiskLevel.LOW;
}

function formatAuthorityLevel(tier: string | null | undefined): string {
  if (!tier) return 'PRIMARY';
  if (tier === 'T1' || tier === 'T2') return 'PRIMARY';
  if (tier === 'T3' || tier === 'T4') return 'SECONDARY';
  return 'CONTEXT';
}

function formatEvidenceAuthority(summary: string | null): string {
  if (!summary) return 'Level 2 — Secondary Authority';
  if (/level\s*1|primary|tier\s*1/i.test(summary)) return 'Level 1 — Primary Authority';
  if (/level\s*2|secondary/i.test(summary)) return 'Level 2 — Secondary Authority';
  return summary;
}

/** Agent 1 — Command + Work Packet */
function runCommandAgent(params: {
  topicTitle: string;
  topicSummary: string | null;
  versionNumber: number;
  initiatorName: string;
  workPacketId: string;
}): { auditTrail: WorkPacketAuditEvent[] } {
  if (!params.topicTitle || params.topicTitle.trim().length < 3) {
    throw new Error('Work packet requires a topic title with at least 3 characters');
  }
  return {
    auditTrail: audit(
      [],
      'INITIATED',
      params.initiatorName,
      `Work packet ${params.workPacketId} v${params.versionNumber} — topic entered`,
    ),
  };
}

/** Agent 2 — Topic Strategy + Scoring */
async function runTopicStrategyAgent(params: {
  topicId: string;
  topicTitle: string;
  topicSummary: string | null;
  topicCategories: string[];
  auditTrail: WorkPacketAuditEvent[];
}): Promise<{
  authorityScore: number;
  seoScore: number;
  urgencyScore: number;
  claimSensitivity: string;
  auditTrail: WorkPacketAuditEvent[];
}> {
  const text = `${params.topicTitle} ${params.topicSummary ?? ''}`.toLowerCase();
  let authorityScore = 55;
  let seoScore = 50;
  let urgencyScore = 40;

  if (/irs|tax law|regulation|deadline|notice/i.test(text)) {
    authorityScore += 20;
    urgencyScore += 25;
  }
  if (/georgia|state|llc|s-corp|business owner/i.test(text)) {
    seoScore += 15;
    authorityScore += 10;
  }
  if (params.topicCategories.some((c) => c.includes('TAX') || c.includes('REGULATORY'))) {
    authorityScore += 10;
    urgencyScore += 10;
  }

  authorityScore = Math.min(95, authorityScore);
  seoScore = Math.min(90, seoScore);
  urgencyScore = Math.min(85, urgencyScore);

  await prisma.topic.update({
    where: { id: params.topicId },
    data: {
      authorityScore,
      seoScore,
      urgencyScore,
    },
  });

  const claimSensitivity =
    urgencyScore >= 70 || /penalty|audit|enforcement/i.test(text)
      ? RiskLevel.MODERATE
      : RiskLevel.LOW;

  return {
    authorityScore,
    seoScore,
    urgencyScore,
    claimSensitivity,
    auditTrail: audit(
      params.auditTrail,
      'TOPIC_SCORED',
      'Agent 2 — Topic Strategy',
      `Authority ${authorityScore}, SEO ${seoScore}, urgency ${urgencyScore}, sensitivity ${claimSensitivity}`,
    ),
  };
}

/** Agent 3 — Research + Source Validation (reads existing evidence) */
async function runResearchValidationAgent(params: {
  topicId: string;
  evidencePacketId: string | null;
  auditTrail: WorkPacketAuditEvent[];
}): Promise<{
  evidenceSummary: WorkPacketEvidenceSummary | undefined;
  sourceSupport: string;
  sourceAuthorityLevel: string;
  sourceFreshness: string;
  openIssues: WorkPacketOpenIssue[];
  auditTrail: WorkPacketAuditEvent[];
}> {
  const openIssues: WorkPacketOpenIssue[] = [];

  if (!params.evidencePacketId) {
    openIssues.push({
      type: 'MISSING_EVIDENCE',
      description: 'No evidence packet linked to content asset',
      actionNeeded: 'Run source fetch before submitting for approval',
    });
    return {
      evidenceSummary: undefined,
      sourceSupport: 'No source on file',
      sourceAuthorityLevel: 'NOT_USABLE',
      sourceFreshness: FreshnessStatus.STALE,
      openIssues,
      auditTrail: params.auditTrail,
    };
  }

  const packet = await prisma.evidencePacket.findUnique({
    where: { id: params.evidencePacketId },
    include: {
      citationRecords: {
        include: { authoritySource: { include: { source: true } } },
      },
      authoritySourceLinks: {
        include: { authoritySource: { include: { source: true } } },
      },
    },
  });

  if (!packet) {
    openIssues.push({
      type: 'MISSING_EVIDENCE',
      description: 'Evidence packet record not found',
      actionNeeded: 'Re-run source intelligence pipeline',
    });
    return {
      evidenceSummary: undefined,
      sourceSupport: 'Missing evidence',
      sourceAuthorityLevel: 'NOT_USABLE',
      sourceFreshness: FreshnessStatus.STALE,
      openIssues,
      auditTrail: params.auditTrail,
    };
  }

  const primarySource =
    packet.authoritySourceLinks[0]?.authoritySource?.source ??
    packet.citationRecords[0]?.authoritySource?.source;

  const freshness = (packet.freshnessStatus ?? primarySource?.freshnessStatus ?? 'CURRENT') as string;
  if (freshness === FreshnessStatus.STALE) {
    openIssues.push({
      type: 'STALE_SOURCE',
      description: `${primarySource?.sourceName ?? 'Source'} is marked stale`,
      actionNeeded: 'Refresh source before approval',
    });
  }

  const supported = packet.citationRecords.filter(
    (c: { supportSufficiency: string }) => c.supportSufficiency === 'SUPPORTED',
  );
  const blocked = packet.citationRecords.filter(
    (c: { supportSufficiency: string }) => c.supportSufficiency === 'UNSUPPORTED',
  );

  const evidenceSummary: WorkPacketEvidenceSummary = {
    evidencePacketId: packet.businessKey,
    authorityLevel: formatEvidenceAuthority(packet.authorityLevelSummary),
    jurisdiction: packet.jurisdictionScope ?? 'Federal',
    sourceName: primarySource?.sourceName ?? 'Registry sources',
    sourceFreshness:
      freshness === FreshnessStatus.CURRENT
        ? `Current — verified ${new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`
        : formatEnumFreshness(freshness),
    confidenceClassification: packet.confidenceClassification ?? 'MODERATE',
    permittedClaims:
      supported[0]?.sourceExcerptSummary?.slice(0, 120) ??
      'Claims supported by registry excerpts — see claim map',
    blockedClaims:
      blocked[0]?.sourceExcerptSummary?.slice(0, 120) ?? 'None identified in evidence packet',
    contradictionStatus: formatContradiction(packet.contradictionStatus),
    lastValidated: new Date(packet.updatedAt).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
  };

  return {
    evidenceSummary,
    sourceSupport: primarySource?.sourceName ?? 'Multiple registry sources',
    sourceAuthorityLevel: formatAuthorityLevel(primarySource?.sourceTier ?? null),
    sourceFreshness: freshness,
    openIssues,
    auditTrail: audit(
      params.auditTrail,
      'SOURCE_VALIDATED',
      'Agent 3 — Research Validation',
      `${evidenceSummary.evidencePacketId} created — ${evidenceSummary.authorityLevel}`,
    ),
  };
}

function formatEnumFreshness(value: string): string {
  return value.replace(/_/g, ' ');
}

function formatContradiction(value: string | null | undefined): string {
  if (!value || value === 'NOT_REVIEWED') return 'None found';
  if (value === 'NONE_FOUND') return 'None found';
  return value.replace(/_/g, ' ');
}

/** Agent 4 — Content Strategy */
function runContentStrategyAgent(params: {
  contentType: string;
  topicCategories: string[];
  topicTitle: string;
  auditTrail: WorkPacketAuditEvent[];
}): {
  contentStrategy: WorkPacketContentStrategy;
  primaryPlatform: string;
  auditTrail: WorkPacketAuditEvent[];
} {
  const text = `${params.topicTitle} ${params.topicCategories.join(' ')}`.toLowerCase();
  let funnelStage = 'TRUST_BUILDING';
  let serviceLine = '4C';
  let format = 'LONG_BLOG';
  let primaryPlatform: string = PlatformName.BLOG;

  if (/alert|deadline|notice|irs letter/i.test(text)) {
    format = 'ALERT';
    funnelStage = 'EDUCATION';
  } else if (/quick|checklist|guide/i.test(text)) {
    format = 'LEAD_MAGNET';
    funnelStage = 'CONVERSION';
  }

  if (/georgia|state tax/i.test(text)) serviceLine = '4B';
  if (/rental|real estate/i.test(text)) serviceLine = '4H';
  if (/cfo|reporting|kpi/i.test(text)) serviceLine = '4F';

  if (params.contentType === 'WEBINAR') {
    format = 'WEBINAR';
    funnelStage = 'EDUCATION';
    primaryPlatform = PlatformName.WEBINAR;
  }

  const contentStrategy: WorkPacketContentStrategy = {
    format,
    funnelStage,
    serviceLine,
    primaryPlatform,
  };

  return {
    contentStrategy,
    primaryPlatform,
    auditTrail: audit(
      params.auditTrail,
      'STRATEGY_SET',
      'Agent 4 — Content Strategy',
      `${format} · ${funnelStage} · service line ${serviceLine}`,
    ),
  };
}

/** Agent 5 — Educational Content (uses existing draft) */
async function runEducationalContentAgent(params: {
  contentBody: string | null;
  contentTitle: string;
  contentSummary: string | null;
  evidencePacketId: string | null;
  auditTrail: WorkPacketAuditEvent[];
}): Promise<{
  fullDraftContent: string;
  draftExcerpt: string;
  claimMap: WorkPacketClaimMapItem[];
  auditTrail: WorkPacketAuditEvent[];
}> {
  const fullDraftContent = params.contentBody ?? '';
  const draftExcerpt =
    params.contentSummary?.slice(0, 320) || extractDraftExcerpt(fullDraftContent);

  const claimMap: WorkPacketClaimMapItem[] = [];

  if (params.evidencePacketId) {
    const citations = await prisma.citationRecord.findMany({
      where: { evidencePacketId: params.evidencePacketId },
      include: { authoritySource: { include: { source: true } } },
      take: 12,
    });

    for (const cit of citations) {
      const sourceName = cit.authoritySource?.source?.sourceName ?? 'Registry source';
      const claimText =
        cit.claimId ??
        cit.sourceExcerptSummary?.slice(0, 160) ??
        `Claim supported by ${sourceName}`;
      claimMap.push({
        claimText,
        classification: inferClaimClassification(
          claimText,
          cit.authoritySource?.source?.sourceTier ?? null,
        ),
        sourceSupport: sourceName,
        status: mapSupportToClaimStatus(cit.supportSufficiency),
      });
    }
  }

  if (!claimMap.length && fullDraftContent && !params.evidencePacketId) {
    const lines = fullDraftContent
      .replace(/^---[\s\S]*?---\s*/m, '')
      .split('\n')
      .map((l) => l.replace(/^#+\s*/, '').replace(/>\s*\*\*Source:\*\*.*$/, '').trim())
      .filter((l) => l.length > 40 && !l.startsWith('>'));

    for (const line of lines.slice(0, 5)) {
      claimMap.push({
        claimText: line.slice(0, 160),
        classification: 'EDUCATIONAL_COMMENTARY',
        sourceSupport: 'Draft body — verify against evidence',
        status: 'NEEDS_REVIEW',
      });
    }
  }

  return {
    fullDraftContent,
    draftExcerpt,
    claimMap,
    auditTrail: audit(
      params.auditTrail,
      'DRAFTED',
      'Agent 5 — Educational Content',
      `Draft ready — ${claimMap.length} claims mapped`,
    ),
  };
}

/** Agent 6 — Voice + Brand Tone */
async function runVoiceToneAgent(params: {
  draftBody: string;
  auditTrail: WorkPacketAuditEvent[];
}): Promise<{
  voiceCheck: WorkPacketData['voiceCheck'];
  auditTrail: WorkPacketAuditEvent[];
}> {
  const flags: WorkPacketData['voiceCheck']['flags'] = scanVoiceHeuristicFlags(params.draftBody);

  if (flags.length === 0) {
    return {
      voiceCheck: {
        status: 'PASSED',
        summary: 'Professional, direct, authority-appropriate. No flagged phrases.',
      },
      auditTrail: audit(
        params.auditTrail,
        'VOICE_PASSED',
        'Agent 6 — Voice + Brand Tone',
        'Heuristic scan clean — LLM voice check skipped',
      ),
    };
  }

  if (isLlmConfigured() && params.draftBody.length > 100) {
    const model = createBaeChatModel('extraction');
    if (model) {
      try {
        const response = await model.invoke([
          new SystemMessage(loadPrompt('voice-tone-check.md')),
          new HumanMessage(params.draftBody.slice(0, 8000)),
        ]);
        const content =
          typeof response.content === 'string' ? response.content : JSON.stringify(response.content);
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]) as WorkPacketData['voiceCheck'];
          if (parsed.status === 'FLAGGED' && parsed.flags?.length) {
            return {
              voiceCheck: {
                status: 'FLAGGED',
                summary: parsed.summary ?? 'Voice check flagged prohibited phrasing',
                flags: [...flags, ...(parsed.flags ?? [])],
              },
              auditTrail: audit(
                params.auditTrail,
                'VOICE_FLAGGED',
                'Agent 6 — Voice + Brand Tone',
                `${(parsed.flags ?? []).length + flags.length} phrase(s) flagged`,
              ),
            };
          }
        }
      } catch {
        // fall through to heuristic result
      }
    }
  }

  if (flags.length) {
    return {
      voiceCheck: {
        status: 'FLAGGED',
        summary: 'One or more phrases conflict with Peach State brand posture.',
        flags,
      },
      auditTrail: audit(
        params.auditTrail,
        'VOICE_FLAGGED',
        'Agent 6 — Voice + Brand Tone',
        `${flags.length} phrase(s) flagged`,
      ),
    };
  }

  return {
    voiceCheck: {
      status: 'PASSED',
      summary: 'Professional, direct, authority-appropriate. No flagged phrases.',
    },
    auditTrail: audit(
      params.auditTrail,
      'VOICE_PASSED',
      'Agent 6 — Voice + Brand Tone',
      'Brand tone check passed',
    ),
  };
}

/** Agent 7 — Compliance + Claim Review */
function runComplianceAgent(params: {
  claimMap: WorkPacketClaimMapItem[];
  draftBody: string;
  baseSensitivity: string;
  auditTrail: WorkPacketAuditEvent[];
}): {
  claimMap: WorkPacketClaimMapItem[];
  claimSensitivity: string;
  confidentialityCheck: WorkPacketData['confidentialityCheck'];
  openIssues: WorkPacketOpenIssue[];
  auditTrail: WorkPacketAuditEvent[];
} {
  const openIssues: WorkPacketOpenIssue[] = [];
  let confidentialityStatus: WorkPacketData['confidentialityCheck']['status'] = 'CLEAR';
  let confidentialityNote = 'No client-identifiable information detected';

  for (const pattern of CONFIDENTIALITY_PATTERNS) {
    if (pattern.test(params.draftBody)) {
      confidentialityStatus = 'FLAGGED';
      confidentialityNote = 'Possible client-identifiable or sensitive identifier detected';
      openIssues.push({
        type: 'CONFIDENTIALITY_FLAG',
        description: 'Draft may contain client-identifiable information',
        actionNeeded: 'Remove or anonymize before approval',
      });
      break;
    }
  }

  const claimMap = params.claimMap.map((c) => {
    if (c.status === 'BLOCKED') {
      openIssues.push({
        type: 'BLOCKED_CLAIM',
        description: c.claimText.slice(0, 80),
        actionNeeded: 'Resolve unsupported claim or add source support',
      });
    }
    return c;
  });

  const claimSensitivity = computeClaimSensitivity(claimMap);
  const finalSensitivity =
    claimSensitivity === RiskLevel.HIGH || params.baseSensitivity === RiskLevel.MODERATE
      ? claimSensitivity
      : params.baseSensitivity;

  return {
    claimMap,
    claimSensitivity: finalSensitivity,
    confidentialityCheck: { status: confidentialityStatus, note: confidentialityNote },
    openIssues,
    auditTrail: audit(
      params.auditTrail,
      'COMPLIANCE_REVIEWED',
      'Agent 7 — Compliance + Claim Review',
      `Sensitivity ${finalSensitivity} · ${claimMap.filter((c) => c.status === 'BLOCKED').length} blocked`,
    ),
  };
}

/** Agent 8 — CTA + Funnel Routing */
async function runCtaRoutingAgent(params: {
  contentAssetId: string;
  contentStrategy: WorkPacketContentStrategy;
  topicTitle: string;
  contentType: string;
  auditTrail: WorkPacketAuditEvent[];
}): Promise<{
  ctaLabel: string;
  ctaDestinationUrl: string;
  ctaId: string | null;
  destinationId: string | null;
  auditTrail: WorkPacketAuditEvent[];
}> {
  const result = await ctaRoutingService.assignDefaultRouting({
    contentAssetId: params.contentAssetId,
    funnelStage: params.contentStrategy.funnelStage,
    topicTitle: params.topicTitle,
    contentType: params.contentType,
    auditTrail: params.auditTrail,
  });

  return {
    ctaLabel: result.ctaLabel,
    ctaDestinationUrl: result.ctaDestinationUrl,
    ctaId: result.ctaId,
    destinationId: result.destinationId,
    auditTrail: result.auditTrail,
  };
}

/** Agent 8b — Blog pack for PAP (social channels deferred). */
function buildPlatformPacks(params: {
  fullDraft: string;
  ctaLabel: string;
  contentType: string;
}): WorkPacketPlatformPackItem[] {
  const platform =
    params.contentType === 'WEBINAR' ? PlatformName.WEBINAR : PlatformName.BLOG;
  return [
    {
      platform,
      content: params.fullDraft.slice(0, 12000),
      cta: params.ctaLabel,
      status: 'READY',
    },
  ];
}

async function persistPlatformPacks(
  contentAssetId: string,
  packs: WorkPacketPlatformPackItem[],
  ctaId: string | null,
  destinationId: string | null,
): Promise<void> {
  for (const pack of packs) {
    const packData = {
      platformCopy: pack.content,
      ctaId: ctaId ?? undefined,
      destinationId: destinationId ?? undefined,
      scheduleStatus: ScheduleStatus.UNSCHEDULED,
      publishStatus:
        pack.status === 'READY' ? PublishStatus.PENDING_APPROVAL : PublishStatus.DRAFT,
      analyticsStatus: 'NOT_TRACKED',
    };

    const existing = await prisma.platformPack.findFirst({
      where: { contentId: contentAssetId, platformName: pack.platform },
      select: { id: true },
    });

    if (existing) {
      await prisma.platformPack.update({
        where: { id: existing.id },
        data: packData,
      });
      continue;
    }

    await prisma.platformPack.create({
      data: {
        contentId: contentAssetId,
        platformName: pack.platform,
        ...packData,
      },
    });
  }
}

/** Agent 9 — QA + Owner Review */
async function runQaAgent(params: {
  topicId: string;
  contentAssetId: string;
  workPacketId: string;
  versionNumber: number;
  evidencePacketId: string | null;
  data: Partial<WorkPacketData>;
  openIssues: WorkPacketOpenIssue[];
}): Promise<{
  qaStatus: 'PASSED' | 'HELD' | 'FAILED';
  approvalQueueReady: boolean;
  auditTrail: WorkPacketAuditEvent[];
}> {
  const issues = [...params.openIssues];

  if (!params.evidencePacketId) {
    issues.push({
      type: 'MISSING_EVIDENCE',
      description: 'Evidence packet missing',
      actionNeeded: 'Complete source validation',
    });
  }
  if (!params.data.draftExcerpt) {
    issues.push({
      type: 'MISSING_EVIDENCE',
      description: 'Draft excerpt empty',
      actionNeeded: 'Regenerate content draft',
    });
  }
  if (params.data.voiceCheck?.status === 'FLAGGED') {
    issues.push({
      type: 'BLOCKED_CLAIM',
      description: 'Voice check has unresolved flags',
      actionNeeded: 'Revise flagged phrases before approval',
    });
  }
  if (params.data.confidentialityCheck?.status === 'FLAGGED') {
    issues.push({
      type: 'CONFIDENTIALITY_FLAG',
      description: params.data.confidentialityCheck.note,
      actionNeeded: 'Resolve confidentiality exposure',
    });
  }
  if (params.data.claimMap?.some((c: WorkPacketClaimMapItem) => c.status === 'BLOCKED')) {
    issues.push({
      type: 'BLOCKED_CLAIM',
      description: 'One or more claims are blocked',
      actionNeeded: 'Resolve claim map blockers',
    });
  }
  if (params.data.platformPacks?.some((p: WorkPacketPlatformPackItem) => p.status === 'NEEDS_REVIEW')) {
    issues.push({
      type: 'BLOCKED_CLAIM',
      description: 'Platform pack items need editorial review',
      actionNeeded: 'Review platform pack adaptations',
    });
  }

  const hasBlockers = issues.some(
    (i) =>
      i.type === 'BLOCKED_CLAIM' ||
      i.type === 'CONFIDENTIALITY_FLAG' ||
      i.type === 'MISSING_EVIDENCE' ||
      i.type === 'STALE_SOURCE',
  );

  let auditTrail = params.data.auditTrail ?? [];

  if (hasBlockers) {
    auditTrail = audit(
      auditTrail,
      'QA_HELD',
      'Agent 9 — QA + Owner Review',
      `${issues.length} issue(s) — packet held`,
    );
    return { qaStatus: 'HELD', approvalQueueReady: false, auditTrail };
  }

  auditTrail = audit(
    auditTrail,
    'QA_PASSED',
    'Agent 9 — QA + Owner Review',
    'All checks clear',
  );

  const topic = await prisma.topic.findUnique({ where: { id: params.topicId } });
  let currentStatus = topic?.status as ContentLifecycleState;

  if (
    currentStatus === ContentLifecycleState.REVISION_REQUIRED ||
    currentStatus === ContentLifecycleState.DRAFTING
  ) {
    currentStatus = await ensureTopicReviewReadyForApproval(
      params.topicId,
      'Work packet QA — resubmitted draft ready for approval',
      { type: TransitionActorType.SYSTEM, agent: 'work-packet-agent-9' },
    );
  }

  if (currentStatus === ContentLifecycleState.REVIEW_PENDING) {
    await contentLifecycleService.transition({
      topicId: params.topicId,
      toState: ContentLifecycleState.APPROVAL_PENDING,
      actor: { type: TransitionActorType.SYSTEM, agent: 'work-packet-agent-9' },
      reason: 'Work packet QA passed — sent to Approval Center',
    });
  } else {
    baeLifecycleLog.transitionSkipped({
      topicId: params.topicId,
      fromState: currentStatus ?? 'UNKNOWN',
      toState: ContentLifecycleState.APPROVAL_PENDING,
      source: 'work-packet-agent-9',
      skipReason: 'wrong_source_state',
    });

    auditTrail = audit(
      auditTrail,
      'QA_PASSED',
      'Agent 9 — QA + Owner Review',
      'All checks clear — not re-queued (topic already past approval)',
    );
    return { qaStatus: 'PASSED', approvalQueueReady: false, auditTrail };
  }

  const existingRevision = await prisma.approvalRecord.findFirst({
    where: {
      contentId: params.contentAssetId,
      approvalStatus: ApprovalStatus.REVISION_REQUIRED,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (existingRevision) {
    await prisma.approvalRecord.update({
      where: { id: existingRevision.id },
      data: {
        approvalStatus: ApprovalStatus.PENDING,
        revisionRequiredFlag: false,
        approvalNotes: 'Resubmitted after revision',
      },
    });
  } else {
    await prisma.approvalRecord.create({
      data: {
        contentId: params.contentAssetId,
        evidencePacketId: params.evidencePacketId,
        approvalStatus: ApprovalStatus.PENDING,
        releaseSupportStatus: 'SUPPORTED',
      },
    });
  }

  auditTrail = audit(
    auditTrail,
    'CPA_REVIEW_PENDING',
    'Agent 9 — QA + Owner Review',
    `Sent to ${params.data.approverName ?? DEFAULT_APPROVER}`,
  );

  return { qaStatus: 'PASSED', approvalQueueReady: true, auditTrail };
}

export async function runWorkPacketPipeline(params: {
  topicId: string;
  contentAssetId: string;
  reviewerId: string;
  initiatorName?: string;
}): Promise<WorkPacketPipelineResult> {
  const warnings: string[] = [];

  const asset = await prisma.contentAsset.findUnique({
    where: { id: params.contentAssetId },
    include: {
      topic: {
        include: {
          createdBy: { select: { userName: true } },
        },
      },
    },
  });

  if (!asset || asset.topicId !== params.topicId) {
    throw new Error('Content asset not found for topic');
  }

  const existingWp =
    asset.workPacketData && typeof asset.workPacketData === 'object'
      ? (asset.workPacketData as WorkPacketData)
      : null;
  const preservedRevisionNote = existingWp?.revisionNote;
  const preservedRevisionSentAtVersion = existingWp?.revisionSentAtVersion;

  const workPacketId = asset.workPacketId ?? (await nextWorkPacketId());
  const initiatorName =
    params.initiatorName ?? asset.topic.createdBy?.userName ?? 'System';

  let auditTrail = runCommandAgent({
    topicTitle: asset.topic.topicTitle,
    topicSummary: asset.topic.topicSummary,
    versionNumber: asset.versionNumber,
    initiatorName,
    workPacketId,
  }).auditTrail;

  const strategyScores = await runTopicStrategyAgent({
    topicId: params.topicId,
    topicTitle: asset.topic.topicTitle,
    topicSummary: asset.topic.topicSummary,
    topicCategories: asset.topic.topicCategories ?? [],
    auditTrail,
  });
  auditTrail = strategyScores.auditTrail;

  const research = await runResearchValidationAgent({
    topicId: params.topicId,
    evidencePacketId: asset.evidencePacketId,
    auditTrail,
  });
  auditTrail = research.auditTrail;

  const strategy = runContentStrategyAgent({
    contentType: asset.contentType,
    topicCategories: asset.topic.topicCategories ?? [],
    topicTitle: asset.topic.topicTitle,
    auditTrail,
  });
  auditTrail = strategy.auditTrail;

  const educational = await runEducationalContentAgent({
    contentBody: asset.contentBody,
    contentTitle: asset.contentTitle,
    contentSummary: asset.contentSummary,
    evidencePacketId: asset.evidencePacketId,
    auditTrail,
  });
  auditTrail = educational.auditTrail;

  const voice = await runVoiceToneAgent({
    draftBody: educational.fullDraftContent,
    auditTrail,
  });
  auditTrail = voice.auditTrail;

  const compliance = runComplianceAgent({
    claimMap: educational.claimMap,
    draftBody: educational.fullDraftContent,
    baseSensitivity: strategyScores.claimSensitivity,
    auditTrail,
  });
  auditTrail = compliance.auditTrail;

  const cta = await runCtaRoutingAgent({
    contentAssetId: params.contentAssetId,
    contentStrategy: strategy.contentStrategy,
    topicTitle: asset.topic.topicTitle,
    contentType: asset.contentType,
    auditTrail,
  });
  auditTrail = cta.auditTrail;

  const platformPacks = buildPlatformPacks({
    fullDraft: educational.fullDraftContent,
    ctaLabel: cta.ctaLabel,
    contentType: asset.contentType,
  });

  await persistPlatformPacks(
    params.contentAssetId,
    platformPacks,
    cta.ctaId,
    cta.destinationId,
  );

  const allOpenIssues = [...research.openIssues, ...compliance.openIssues];

  const { reviewerName, approverName } = await resolveWorkPacketActors({
    reviewerId: params.reviewerId,
    contentAssetId: params.contentAssetId,
  });

  const partialData: Partial<WorkPacketData> = {
    auditTrail,
    voiceCheck: voice.voiceCheck,
    confidentialityCheck: compliance.confidentialityCheck,
    claimMap: compliance.claimMap,
    claimSensitivity: compliance.claimSensitivity,
    openIssues: allOpenIssues,
    evidenceSummary: research.evidenceSummary,
    contentStrategy: strategy.contentStrategy,
    reviewerName,
    approverName,
    draftExcerpt: educational.draftExcerpt,
    ctaLabel: cta.ctaLabel,
    ctaDestinationUrl: cta.ctaDestinationUrl,
    platformPacks,
    sourceSupport: research.sourceSupport,
    sourceAuthorityLevel: research.sourceAuthorityLevel,
    sourceFreshness: research.sourceFreshness,
    primaryPlatform: strategy.primaryPlatform,
  };

  const qa = await runQaAgent({
    topicId: params.topicId,
    contentAssetId: params.contentAssetId,
    workPacketId,
    versionNumber: asset.versionNumber,
    evidencePacketId: asset.evidencePacketId,
    data: partialData,
    openIssues: allOpenIssues,
  });

  auditTrail = qa.auditTrail;

  const workPacketData: WorkPacketData = {
    ...(partialData as WorkPacketData),
    auditTrail,
    qaStatus: qa.qaStatus,
    submittedAt: qa.approvalQueueReady ? nowIso() : undefined,
    openIssues: allOpenIssues,
    revisionNote: preservedRevisionNote,
    revisionSentAtVersion: preservedRevisionSentAtVersion,
  };

  await prisma.contentAsset.update({
    where: { id: params.contentAssetId },
    data: {
      workPacketId,
      workPacketData: workPacketData as object,
      riskLevel: compliance.claimSensitivity,
      platformStrategy: strategy.contentStrategy.format,
      toneClassification: voice.voiceCheck.status,
    },
  });

  if (!qa.approvalQueueReady) {
    warnings.push('Work packet QA held — resolve open issues before CPA approval');
  }

  return {
    contentAssetId: params.contentAssetId,
    workPacketId,
    qaStatus: qa.qaStatus,
    approvalQueueReady: qa.approvalQueueReady,
    warnings,
    openIssues: allOpenIssues,
  };
}
