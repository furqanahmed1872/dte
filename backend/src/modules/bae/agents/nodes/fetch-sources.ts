import { env } from '../../../../config/env';
import { prisma } from '../../../../lib/prisma';
import { FetchStatus, SourceTier } from '../../models/enums';
import type { SourceFetchLogDto } from '../../models/source-intelligence.types';
import { sourceFetchService } from '../../services/source-fetch.service';
import { sourceSelectionService } from '../../services/source-selection.service';
import { tierGovernanceService } from '../../services/tier-governance.service';
import { ensureAuthorityForSource } from '../../services/authority-source.service';
import { categoriesFromTopicRecord } from '../../services/topic-classification.service';
import type { ContentCategory } from '../../utils/source-categories';
import { isUsableExcerpt } from '../../utils/excerpt';
import { mapWithConcurrency } from '../../utils/map-with-concurrency';
import type { GraphExcerpt, SourceIntelligenceGraphState } from '../graph-state';

const MAX_REPLACEMENTS_PER_SLOT = 2;

function excerptFromLog(
  log: { id: string; businessKey: string; excerptText?: string | null; fetchUrl?: string },
  sourceName: string,
  authoritySourceId?: string,
): GraphExcerpt | null {
  if (!isUsableExcerpt(log.excerptText, log.fetchUrl)) return null;
  return {
    businessKey: log.businessKey,
    sourceName,
    text: log.excerptText!,
    authoritySourceId,
    fetchLogId: log.id,
  };
}

function logToDto(log: {
  id: string;
  topicId: string;
  businessKey: string;
  fetchUrl: string;
  contentType: string;
  excerptText: string | null;
  fetchStatus: string;
  fetchedAt: Date;
  httpStatus: number | null;
  errorMessage?: string | null;
}): SourceFetchLogDto {
  return {
    id: log.id,
    topicId: log.topicId,
    businessKey: log.businessKey,
    fetchUrl: log.fetchUrl,
    contentType: log.contentType,
    excerptText: log.excerptText,
    fetchStatus: log.fetchStatus,
    fetchedAt: log.fetchedAt.toISOString(),
    httpStatus: log.httpStatus,
    errorMessage: log.errorMessage ?? null,
  };
}

function blockedReasonFromFailures(failures: string[]): string {
  if (failures.some((f) => f.includes('Tier 0') || f.includes('client evidence'))) {
    return failures.find((f) => f.includes('Tier 0')) ?? failures[0]!;
  }
  if (failures.some((f) => f.includes('stale') || f.includes('STALE') || f.includes('DR-08'))) {
    return (
      'A selected source is marked stale — live fetch blocked. ' +
      'Retry Create draft to pick fresh sources, or refresh the source in Source Registry.'
    );
  }
  if (failures.some((f) => f.includes('Gate 2') || f.includes('No usable') || f.includes('Empty page'))) {
    return (
      'Could not read usable content from the selected source URLs. ' +
      'Retry Create draft — the agent will pick different sources by topic category.'
    );
  }
  if (failures.length) return failures.join('; ');
  return 'No usable excerpts — LLM blocked from inventing content';
}

async function fetchOneSource(params: {
  topicId: string;
  sourceId: string;
  forceLive?: boolean;
}): Promise<{
  excerpt: GraphExcerpt | null;
  logs: SourceFetchLogDto[];
  failure?: string;
  businessKey?: string;
}> {
  const logs: SourceFetchLogDto[] = [];
  const source = await prisma.source.findUnique({ where: { id: params.sourceId } });
  if (!source) {
    return { excerpt: null, logs, failure: `Source ${params.sourceId} not found` };
  }

  if (source.sourceTier === SourceTier.T0) {
    return {
      excerpt: null,
      logs,
      failure: `Tier 0 sources are client evidence portals, not blog sources (${source.businessKey ?? params.sourceId})`,
      businessKey: source.businessKey ?? undefined,
    };
  }

  const authority = await ensureAuthorityForSource(source);

  try {
    tierGovernanceService.validateBeforeFetch(source);
  } catch (err) {
    return {
      excerpt: null,
      logs,
      failure: err instanceof Error ? err.message : 'Blocked by governance',
      businessKey: source.businessKey ?? undefined,
    };
  }

  const log = await sourceFetchService.fetchForTopic({
    topicId: params.topicId,
    sourceId: params.sourceId,
    authoritySourceId: authority.id,
    forceLive: params.forceLive,
  });
  logs.push(log);

  const liveExcerpt = excerptFromLog(log, source.sourceName, authority.id);
  if (liveExcerpt) {
    return { excerpt: liveExcerpt, logs, businessKey: source.businessKey ?? undefined };
  }

  const cached = await sourceFetchService.findCachedExcerptLog(params.topicId, params.sourceId);
  if (cached && isUsableExcerpt(cached.excerptText, cached.fetchUrl)) {
    logs.push(logToDto(cached));
    const cachedExcerpt = excerptFromLog(cached, source.sourceName, authority.id);
    if (cachedExcerpt) {
      return { excerpt: cachedExcerpt, logs, businessKey: source.businessKey ?? undefined };
    }
  }

  const summaryLog = await sourceFetchService.createRegistrySummaryLog({
    topicId: params.topicId,
    sourceId: params.sourceId,
    authoritySourceId: authority.id,
    source,
  });
  if (summaryLog) {
    logs.push(summaryLog);
    const summaryExcerpt = excerptFromLog(summaryLog, source.sourceName, authority.id);
    if (summaryExcerpt) {
      return { excerpt: summaryExcerpt, logs, businessKey: source.businessKey ?? undefined };
    }
  }

  const failure =
    log.errorMessage ??
    (log.fetchStatus !== FetchStatus.SUCCESS
      ? `Fetch ${log.fetchStatus} for ${source.businessKey ?? params.sourceId}`
      : `Empty page content for ${source.businessKey ?? params.sourceId}`);

  return { excerpt: null, logs, failure, businessKey: source.businessKey ?? undefined };
}

type FetchSlotContext = {
  topicId: string;
  forceLive?: boolean;
  topicTitle: string;
  topicSummary?: string | null;
  topicCategories: ContentCategory[];
  triedBusinessKeys: Set<string>;
  keyLock: { pending: Promise<void> };
};

async function claimBusinessKey(
  ctx: FetchSlotContext,
  businessKey: string | undefined,
): Promise<boolean> {
  if (!businessKey) return true;
  let claimed = false;
  ctx.keyLock.pending = ctx.keyLock.pending.then(() => {
    if (!ctx.triedBusinessKeys.has(businessKey)) {
      ctx.triedBusinessKeys.add(businessKey);
      claimed = true;
    }
  });
  await ctx.keyLock.pending;
  return claimed;
}

async function fetchSourceSlot(
  initialSourceId: string,
  ctx: FetchSlotContext,
): Promise<{
  excerpt: GraphExcerpt | null;
  logs: SourceFetchLogDto[];
  failures: string[];
}> {
  const logs: SourceFetchLogDto[] = [];
  const failures: string[] = [];
  let replacementsUsed = 0;
  let currentSourceId = initialSourceId;

  while (replacementsUsed <= MAX_REPLACEMENTS_PER_SLOT) {
    const source = await prisma.source.findUnique({ where: { id: currentSourceId } });
    const businessKey = source?.businessKey;
    if (businessKey && !(await claimBusinessKey(ctx, businessKey))) {
      break;
    }

    const result = await fetchOneSource({
      topicId: ctx.topicId,
      sourceId: currentSourceId,
      forceLive: ctx.forceLive,
    });
    logs.push(...result.logs);

    if (result.excerpt) {
      return { excerpt: result.excerpt, logs, failures };
    }

    if (result.failure) failures.push(result.failure);
    if (replacementsUsed >= MAX_REPLACEMENTS_PER_SLOT) break;

    const replacement = await sourceSelectionService.selectReplacement({
      topicTitle: ctx.topicTitle,
      topicSummary: ctx.topicSummary,
      topicCategories: ctx.topicCategories,
      excludeBusinessKeys: [...ctx.triedBusinessKeys],
    });

    if (!replacement) break;

    currentSourceId = replacement.id;
    replacementsUsed += 1;
  }

  return { excerpt: null, logs, failures };
}

export async function fetchSourcesNode(
  state: SourceIntelligenceGraphState,
): Promise<Partial<SourceIntelligenceGraphState>> {
  if (state.status === 'BLOCKED') return {};

  const fetchStartedAt = Date.now();
  const topic = await prisma.topic.findUnique({ where: { id: state.topicId } });
  const topicCategories = categoriesFromTopicRecord(
    topic?.topicCategories,
    topic?.topicTitle ?? '',
    topic?.topicSummary,
  );

  const fetchLogs: SourceFetchLogDto[] = [];
  const excerpts: GraphExcerpt[] = [];
  const failures: string[] = [];
  const triedBusinessKeys = new Set<string>();
  const slotCtx: FetchSlotContext = {
    topicId: state.topicId,
    forceLive: state.forceLiveFetch,
    topicTitle: topic?.topicTitle ?? state.topicTitle ?? '',
    topicSummary: topic?.topicSummary ?? state.topicSummary,
    topicCategories,
    triedBusinessKeys,
    keyLock: { pending: Promise.resolve() },
  };

  const slotResults = await mapWithConcurrency(
    state.sourceIds,
    env.SOURCE_FETCH_CONCURRENCY,
    (sourceId) => fetchSourceSlot(sourceId, slotCtx),
  );

  for (const slot of slotResults) {
    fetchLogs.push(...slot.logs);
    failures.push(...slot.failures);
    if (slot.excerpt) excerpts.push(slot.excerpt);
  }

  const fetchDurationMs = Date.now() - fetchStartedAt;

  if (!excerpts.length) {
    return {
      fetchLogs,
      excerpts,
      fetchDurationMs,
      status: fetchLogs.some((l) => l.fetchStatus === FetchStatus.SUCCESS) ? 'PARTIAL' : 'BLOCKED',
      blockedReason: blockedReasonFromFailures(failures),
    };
  }

  return { fetchLogs, excerpts, fetchDurationMs };
}
