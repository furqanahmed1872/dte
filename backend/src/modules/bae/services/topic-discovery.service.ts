import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { prisma } from '../../../lib/prisma';
import { RegistryApprovalState, SourceTier } from '../models/enums';
import {
  topicDiscoveryJobResultSchema,
  type TopicDiscoveryJobResult,
  type TopicDiscoverySuggestion,
  type RegistryExcerpt,
} from '../models/topic-discovery.schema';
import { createBaeChatModel, isLlmConfigured } from './llm-client';
import { sourceFetchService } from './source-fetch.service';
import {
  sampleSourcesPerTier,
  type DiscoverySourceRow,
} from '../utils/topic-discovery-source-select';
import {
  buildTierGroupedDiscoveryContext,
  enrichSuggestionSourceRefs,
} from '../utils/topic-discovery-context';

function loadDiscoveryPrompt(): string {
  try {
    return readFileSync(
      join(process.cwd(), 'src/modules/bae/prompts', 'topic-discovery.md'),
      'utf8',
    );
  } catch {
    return 'Propose generic blog and webinar topic ideas from registry excerpts. Return JSON with suggestions array.';
  }
}

export function parseTopicDiscoveryLlmResponse(raw: string): TopicDiscoverySuggestion[] {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return [];
  const parsed = JSON.parse(match[0]) as { suggestions?: unknown[] };
  const result = topicDiscoveryJobResultSchema.safeParse({
    suggestions: parsed.suggestions ?? [],
    tiersScanned: [],
    sourcesFetched: 0,
  });
  if (!result.success) return [];
  return result.data.suggestions;
}

async function loadApprovedRegistrySources(): Promise<DiscoverySourceRow[]> {
  const rows = await prisma.source.findMany({
    where: {
      businessKey: { startsWith: 'ASR-' },
      approvalState: RegistryApprovalState.APPROVED,
      sourceTier: { not: SourceTier.T7 },
    },
    select: {
      id: true,
      businessKey: true,
      sourceName: true,
      sourceTier: true,
      primaryUrl: true,
      updatedAt: true,
    },
    orderBy: { updatedAt: 'desc' },
  });

  return rows
    .filter((r) => r.businessKey && r.sourceTier)
    .map((r) => ({
      id: r.id,
      businessKey: r.businessKey!,
      sourceName: r.sourceName,
      sourceTier: r.sourceTier!,
      primaryUrl: r.primaryUrl,
      updatedAt: r.updatedAt,
    }));
}

export class TopicDiscoveryService {
  async discover(): Promise<TopicDiscoveryJobResult> {
    if (!isLlmConfigured()) {
      throw new Error('LLM is not configured — set OPENROUTER_API_KEY to run topic discovery');
    }

    const catalog = await loadApprovedRegistrySources();
    if (!catalog.length) {
      throw new Error('No approved registry sources available for discovery');
    }

    const { selected, tiersScanned } = sampleSourcesPerTier(catalog);
    if (!selected.length) {
      throw new Error('No registry sources selected for discovery scan');
    }

    const fetchResults = await Promise.all(
      selected.map(async (source) => {
        const fetched = await sourceFetchService.fetchRegistryLandingExcerpt(source.id);
        return { source, fetched };
      }),
    );

    const excerpts: RegistryExcerpt[] = fetchResults
      .filter(
        (r): r is typeof r & { fetched: NonNullable<typeof r.fetched> } =>
          r.fetched != null && Boolean(r.fetched.excerpt?.trim()),
      )
      .map((r) => ({
        sourceId: r.source.id,
        businessKey: r.source.businessKey,
        sourceName: r.source.sourceName,
        tier: r.source.sourceTier,
        fetchUrl: r.fetched.fetchUrl,
        excerpt: r.fetched.excerpt.slice(0, 4000),
      }));

    if (!excerpts.length) {
      throw new Error(
        'Could not fetch usable excerpts from registry sources — check network or source URLs',
      );
    }

    const model = createBaeChatModel('content');
    if (!model) {
      throw new Error('LLM is not configured — set OPENROUTER_API_KEY to run topic discovery');
    }

    const tierContext = buildTierGroupedDiscoveryContext(excerpts, tiersScanned);

    const response = await model.invoke([
      new SystemMessage(loadDiscoveryPrompt()),
      new HumanMessage(
        `${tierContext}\n\n---\nProduce 8–12 US-wide professional topics as JSON. Each must cite sourceRefs from the businessKeys above. No assumed state or "small business" unless excerpts say so.`,
      ),
    ]);

    const raw = typeof response.content === 'string' ? response.content : JSON.stringify(response.content);
    let suggestions = parseTopicDiscoveryLlmResponse(raw);

    if (!suggestions.length) {
      throw new Error('LLM returned no valid topic suggestions');
    }

    suggestions = enrichSuggestionSourceRefs(suggestions, excerpts);

    const knownKeys = new Set(excerpts.map((e) => e.businessKey));
    suggestions = suggestions.map((s) => ({
      ...s,
      sourceRefs: (s.sourceRefs ?? []).filter((ref) => knownKeys.has(ref.businessKey)),
    }));

    const withoutRefs = suggestions.filter((s) => !s.sourceRefs.length);
    if (withoutRefs.length > 0) {
      throw new Error('LLM returned suggestions without valid registry source references');
    }

    return {
      suggestions,
      tiersScanned,
      sourcesFetched: excerpts.length,
    };
  }
}

export const topicDiscoveryService = new TopicDiscoveryService();
