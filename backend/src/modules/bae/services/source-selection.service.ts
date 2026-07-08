import { prisma } from '../../../lib/prisma';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { ValidationError } from '../../../errors/app-error';
import { RegistryApprovalState, SourceTier } from '../models/enums';
import { createBaeChatModel, isLlmConfigured } from './llm-client';
import { tierGovernanceService } from './tier-governance.service';
import {
  categoryOverlap,
  deriveSourceCategories,
  inferTopicCategories,
  type ContentCategory,
} from '../utils/source-categories';
import { mapSourceTypeToTopicType } from '../utils/map-source-to-topic-type';

const MAX_SOURCES = Number(process.env.BAE_MAX_SOURCES_PER_TOPIC ?? 10);

export type SourceCatalogEntry = {
  id: string;
  businessKey: string;
  sourceName: string;
  sourceTier: string;
  sourceType: string;
  sourceClass: string | null;
  jurisdiction: string | null;
  permittedUse: string | null;
  primaryUrl: string | null;
  contentCategories: ContentCategory[];
};

function hostnameFromUrl(url: string | null | undefined): string | null {
  if (!url?.trim()) return null;
  try {
    return new URL(url).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return null;
  }
}

/** Group IRS newsroom, forms, tax-pros, etc. into one family for diversity caps. */
function sourceFamily(entry: SourceCatalogEntry): string {
  const name = entry.sourceName.toLowerCase();
  const host = hostnameFromUrl(entry.primaryUrl) ?? '';
  if (/^irs|internal revenue/.test(name) || host === 'irs.gov') {
    return 'family:irs';
  }
  if (/treasury/.test(name)) return 'family:treasury';
  if (/tax foundation/.test(name)) return 'family:tax-foundation';
  if (/tax policy center/.test(name)) return 'family:tpc';
  if (/bloomberg/.test(name)) return 'family:bloomberg';
  if (/georgia|dor/.test(name)) return 'family:ga-dor';
  return `family:${host || name.slice(0, 24)}`;
}

const MAX_PER_SOURCE_FAMILY = Number(process.env.BAE_MAX_SOURCES_PER_FAMILY ?? 2);
const MIN_DISTINCT_FAMILIES = Number(process.env.BAE_MIN_SOURCE_FAMILIES ?? 3);

const TAX_TOPIC_CATEGORIES: ContentCategory[] = [
  'TAX_FEDERAL',
  'TAX_STATE',
  'ACCOUNTING_STANDARDS',
];

function tierRank(tier: string | null | undefined): number {
  const match = tier?.match(/^T(\d)$/);
  return match ? Number(match[1]) : 99;
}

export function buildTierBreakdown(
  businessKeys: string[],
  catalog: SourceCatalogEntry[],
): Record<string, number> {
  const breakdown: Record<string, number> = {};
  for (const key of businessKeys) {
    const entry = catalog.find((c) => c.businessKey === key);
    const tier = entry?.sourceTier ?? 'UNKNOWN';
    breakdown[tier] = (breakdown[tier] ?? 0) + 1;
  }
  return breakdown;
}

function entryPassesGovernance(entry: SourceCatalogEntry): boolean {
  try {
    tierGovernanceService.assertEligibleForBlogIntake({
      businessKey: entry.businessKey,
      sourceTier: entry.sourceTier,
      primaryUrl: entry.primaryUrl,
    });
    tierGovernanceService.assertApprovedForFetch({
      businessKey: entry.businessKey,
      sourceTier: entry.sourceTier,
      approvalState: RegistryApprovalState.APPROVED,
      primaryUrl: entry.primaryUrl,
    });
    return true;
  } catch {
    return false;
  }
}

function filterGovernanceEligible(
  businessKeys: string[],
  catalog: SourceCatalogEntry[],
): string[] {
  return businessKeys.filter((key) => {
    const entry = catalog.find((c) => c.businessKey === key);
    return entry ? entryPassesGovernance(entry) : false;
  });
}

function enforceTierMix(
  businessKeys: string[],
  catalog: SourceCatalogEntry[],
  topicCats: ContentCategory[],
  topicTitle: string,
  topicSummary: string | null | undefined,
  maxSources: number,
): string[] {
  let keys = [...businessKeys];
  const taxTopic = topicCats.some((c) => TAX_TOPIC_CATEGORIES.includes(c));
  const educationOnly =
    topicCats.includes('BUSINESS_EDUCATION') &&
    !topicCats.some((c) => TAX_TOPIC_CATEGORIES.includes(c));

  const entriesFor = (list: string[]) =>
    list
      .map((k) => catalog.find((c) => c.businessKey === k))
      .filter((e): e is SourceCatalogEntry => e != null);

  if (taxTopic) {
    let entries = entriesFor(keys);
    const t1t2 = entries.filter((e) => tierRank(e.sourceTier) <= 2);
    if (t1t2.length < 1) {
      const ranked = rankCatalog(topicTitle, topicSummary, topicCats, catalog);
      const authority = ranked.find(
        (r) =>
          tierRank(r.entry.sourceTier) <= 2 &&
          !keys.includes(r.entry.businessKey) &&
          entryPassesGovernance(r.entry),
      );
      if (authority) {
        if (keys.length >= maxSources) keys = keys.slice(0, maxSources - 1);
        keys.unshift(authority.entry.businessKey);
      }
    }

    entries = entriesFor(keys);
    const t5t6 = entries.filter((e) => tierRank(e.sourceTier) >= 5);
    if (t5t6.length > 1) {
      const dropKeys = new Set(
        t5t6
          .slice(1)
          .map((e) => e.businessKey),
      );
      keys = keys.filter((k) => !dropKeys.has(k));
    }
  }

  if (educationOnly) {
    const ranked = rankCatalog(topicTitle, topicSummary, topicCats, catalog);
    const preferred = ranked.filter(
      (r) =>
        tierRank(r.entry.sourceTier) >= 4 &&
        tierRank(r.entry.sourceTier) <= 5 &&
        entryPassesGovernance(r.entry),
    );
    if (preferred.length) {
      const preferredKeys = preferred.slice(0, maxSources).map((r) => r.entry.businessKey);
      keys = [...new Set([...preferredKeys, ...keys])].slice(0, maxSources);
    }
  }

  return keys;
}

function scoreSource(
  topicText: string,
  topicCats: ContentCategory[],
  source: SourceCatalogEntry,
): number {
  const hay = topicText.toLowerCase();
  let score = categoryOverlap(topicCats, source.contentCategories) * 5;

  const name = source.sourceName.toLowerCase();
  for (const token of name.split(/\W+/).filter((t) => t.length > 3)) {
    if (hay.includes(token)) score += 3;
  }
  if (/irs|federal|estimated tax|withholding|income tax/i.test(hay) && /irs/i.test(name)) score += 4;
  if (/georgia|peach/i.test(hay) && /georgia|dor/i.test(name)) score += 4;
  if (/education|school|student/i.test(hay) && source.contentCategories.includes('BUSINESS_EDUCATION')) {
    score += 6;
  }
  if (/education|school|student|university|curriculum/i.test(hay)) {
    if (/harvard business review|brookings|nber|mckinsey/i.test(name)) score += 8;
    if (/tax foundation|tax policy center|institute on taxation|itep|cato institute/i.test(name)) {
      score -= 30;
    }
  }
  if (topicCats.some((c) => TAX_TOPIC_CATEGORIES.includes(c))) {
    if (/irs|forms and publications|department of revenue|georgia dor|ohio department of taxation/i.test(name)) {
      score += 6;
    }
    if (
      /secretary of state|supreme court|lara|legislative registry/i.test(name) &&
      !/revenue|tax|treasury/i.test(name)
    ) {
      score -= 35;
    }
  }
  if (
    !topicCats.some((c) => c === 'TAX_FEDERAL' || c === 'TAX_STATE' || c === 'ACCOUNTING_STANDARDS') &&
    (/irs|internal revenue|tax court|treasury/i.test(name) ||
      (source.contentCategories.includes('TAX_FEDERAL') &&
        !source.contentCategories.includes('BUSINESS_EDUCATION') &&
        !source.contentCategories.includes('FINANCIAL_NEWS')))
  ) {
    score -= 50;
  }
  return score;
}

function filterCatalogForTopic(
  topicCats: ContentCategory[],
  catalog: SourceCatalogEntry[],
): SourceCatalogEntry[] {
  const taxTopic = topicCats.some((c) => TAX_TOPIC_CATEGORIES.includes(c));
  const educationTopic =
    topicCats.includes('BUSINESS_EDUCATION') &&
    !topicCats.some((c) => TAX_TOPIC_CATEGORIES.includes(c));

  if (educationTopic) {
    return catalog.filter((s) => {
      const name = s.sourceName.toLowerCase();
      if (/tax foundation|tax policy center|institute on taxation|itep|irs|internal revenue/i.test(name)) {
        return false;
      }
      if (/irs|internal revenue|tax court/i.test(name)) return false;
      return categoryOverlap(topicCats, s.contentCategories) > 0;
    });
  }

  if (taxTopic) return catalog;

  return catalog.filter((s) => {
    if (/irs|internal revenue|tax court/i.test(s.sourceName)) return false;
    const overlap = categoryOverlap(topicCats, s.contentCategories);
    if (overlap > 0) return true;
    const taxOnly = s.contentCategories.every(
      (c) =>
        c === 'TAX_FEDERAL' ||
        c === 'TAX_STATE' ||
        c === 'REGULATORY_COMPLIANCE' ||
        c === 'TECHNICAL_RESEARCH',
    );
    return !taxOnly;
  });
}

function validateSelection(
  businessKeys: string[],
  topicCats: ContentCategory[],
  catalog: SourceCatalogEntry[],
): string[] {
  return businessKeys.filter((k) => {
    const entry = catalog.find((c) => c.businessKey === k);
    if (!entry) return false;
    return categoryOverlap(topicCats, entry.contentCategories) > 0;
  });
}

function rankCatalog(
  topicTitle: string,
  topicSummary: string | null | undefined,
  topicCats: ContentCategory[],
  catalog: SourceCatalogEntry[],
): Array<{ entry: SourceCatalogEntry; score: number }> {
  const text = `${topicTitle} ${topicSummary ?? ''}`;
  return catalog
    .map((entry) => ({ entry, score: scoreSource(text, topicCats, entry) }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Prevent 5× irs.gov picks — cap per org family and prefer distinct hostnames/tiers.
 */
function diversifyBusinessKeys(
  rankedKeys: string[],
  catalog: SourceCatalogEntry[],
  topicCats: ContentCategory[],
  topicTitle: string,
  topicSummary: string | null | undefined,
  maxSources: number,
): string[] {
  const ranked = rankCatalog(topicTitle, topicSummary, topicCats, catalog).filter((r) =>
    rankedKeys.includes(r.entry.businessKey),
  );
  if (!ranked.length) {
    return rankCatalog(topicTitle, topicSummary, topicCats, catalog)
      .slice(0, maxSources)
      .map((r) => r.entry.businessKey);
  }

  const picked: SourceCatalogEntry[] = [];
  const familyCount = new Map<string, number>();
  const hostCount = new Map<string, number>();
  const tiers = new Set<string>();

  const tryPick = (entry: SourceCatalogEntry, familyCap: number) => {
    const family = sourceFamily(entry);
    const host = hostnameFromUrl(entry.primaryUrl);
    if ((familyCount.get(family) ?? 0) >= familyCap) return false;
    if (host && (hostCount.get(host) ?? 0) >= familyCap) return false;
    picked.push(entry);
    familyCount.set(family, (familyCount.get(family) ?? 0) + 1);
    if (host) hostCount.set(host, (hostCount.get(host) ?? 0) + 1);
    tiers.add(entry.sourceTier);
    return true;
  };

  for (const { entry } of ranked) {
    if (picked.length >= maxSources) break;
    tryPick(entry, MAX_PER_SOURCE_FAMILY);
  }

  const families = () => new Set(picked.map((e) => sourceFamily(e))).size;
  if (families() < MIN_DISTINCT_FAMILIES) {
    for (const { entry } of rankCatalog(topicTitle, topicSummary, topicCats, catalog)) {
      if (picked.length >= maxSources) break;
      if (picked.some((p) => p.businessKey === entry.businessKey)) continue;
      if (tryPick(entry, 1)) continue;
    }
  }

  const taxTopic = topicCats.some((c) => TAX_TOPIC_CATEGORIES.includes(c));
  if (taxTopic && !tiers.has('T4') && !tiers.has('T5') && !tiers.has('T6')) {
    for (const tier of ['T5', 'T4', 'T6'] as const) {
      const alt = rankCatalog(topicTitle, topicSummary, topicCats, catalog).find(
        (r) =>
          r.entry.sourceTier === tier &&
          !picked.some((p) => p.businessKey === r.entry.businessKey) &&
          sourceFamily(r.entry) !== 'family:irs',
      );
      if (!alt) continue;
      if (picked.length >= maxSources) picked.pop();
      tryPick(alt.entry, 1);
      break;
    }
  }

  return picked.map((e) => e.businessKey);
}

async function loadCatalog(): Promise<SourceCatalogEntry[]> {
  return prisma.source
    .findMany({
      where: {
        businessKey: { startsWith: 'ASR-' },
        sourceTier: { not: SourceTier.T0 },
        approvalState: { in: [RegistryApprovalState.APPROVED, RegistryApprovalState.RESTRICTED] },
      },
      select: {
        id: true,
        businessKey: true,
        sourceName: true,
        sourceTier: true,
        sourceType: true,
        sourceClassification: true,
        jurisdictionScope: true,
        permittedUse: true,
        primaryUrl: true,
      },
      orderBy: { businessKey: 'asc' },
    })
    .then((rows) =>
      rows.map((r) => {
        const base = {
          sourceTier: r.sourceTier,
          sourceClass: r.sourceClassification,
          sourceType: r.sourceType,
          sourceName: r.sourceName,
          permittedUse: r.permittedUse,
        };
        return {
          id: r.id,
          businessKey: r.businessKey!,
          sourceName: r.sourceName,
          sourceTier: r.sourceTier ?? 'T1',
          sourceType: r.sourceType,
          sourceClass: r.sourceClassification,
          jurisdiction: r.jurisdictionScope,
          permittedUse: r.permittedUse,
          primaryUrl: r.primaryUrl,
          contentCategories: deriveSourceCategories(base),
        };
      }),
    );
}

async function selectWithLlm(
  topicTitle: string,
  topicSummary: string | null | undefined,
  topicCats: ContentCategory[],
  catalog: SourceCatalogEntry[],
): Promise<string[]> {
  const model = createBaeChatModel('extraction');
  if (!model) return [];

  const compact = catalog.map((s) => ({
    id: s.businessKey,
    name: s.sourceName,
    categories: s.contentCategories,
    tier: s.sourceTier,
  }));

  const prompt = `You route blog topics to ASR registry sources by CONTENT CATEGORY.
Topic categories: ${topicCats.join(', ')}
Pick the MINIMUM number of sources needed (typically 3–5 for tax topics, 2–4 for narrow topics).
Never exceed ${MAX_SOURCES} sources.
**Diversity rules (required):**
- Do NOT pick more than 2 sources from the same organization (e.g. max 2 IRS pages — not newsroom + forms + tax-pros + homepage).
- Include at least one non-IRS source when topic is tax (Tax Foundation, Tax Policy Center, Bloomberg Tax, Georgia DOR, Treasury, etc.).
- Prefer different hostnames and tiers (T1 authority + T4/T5 analysis/news).
Do NOT pick tax/IRS sources for unrelated topics (e.g. school education → news, think-tank, education-policy sources).
Return JSON only: { "businessKeys": ["ASR-T5-001", ...] }`;

  const response = await model.invoke([
    new SystemMessage(prompt),
    new HumanMessage(
      `Topic: ${topicTitle}\nSummary: ${topicSummary ?? 'n/a'}\n\nCatalog:\n${JSON.stringify(compact)}`,
    ),
  ]);

  const raw = typeof response.content === 'string' ? response.content : JSON.stringify(response.content);
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return [];
  const parsed = JSON.parse(match[0]) as { businessKeys?: string[] };
  return (parsed.businessKeys ?? []).filter((k) => catalog.some((c) => c.businessKey === k));
}

function selectWithHeuristics(
  topicTitle: string,
  topicSummary: string | null | undefined,
  topicCats: ContentCategory[],
  catalog: SourceCatalogEntry[],
  maxSources: number,
): string[] {
  const ranked = rankCatalog(topicTitle, topicSummary, topicCats, catalog);
  const best = ranked[0]?.score ?? 0;
  const minScore = Math.max(4, best - 2);
  const keys = ranked
    .filter((r) => r.score >= minScore)
    .slice(0, maxSources * 2)
    .map((r) => r.entry.businessKey);
  return diversifyBusinessKeys(keys, catalog, topicCats, topicTitle, topicSummary, maxSources);
}

export class SourceSelectionService {
  async hasMatchingSources(topicCategories: ContentCategory[]): Promise<boolean> {
    const fullCatalog = await loadCatalog();
    return filterCatalogForTopic(topicCategories, fullCatalog).length > 0;
  }

  async selectForTopic(params: {
    topicTitle: string;
    topicSummary?: string | null;
    topicCategories?: ContentCategory[];
    excludeBusinessKeys?: string[];
    maxSources?: number;
  }): Promise<{
    sourceIds: string[];
    businessKeys: string[];
    topicType: string;
    topicCategories: ContentCategory[];
    tierBreakdown: Record<string, number>;
  }> {
    const topicCategories =
      params.topicCategories?.length
        ? params.topicCategories
        : inferTopicCategories(params.topicTitle, params.topicSummary);
    const maxSources = params.maxSources ?? MAX_SOURCES;
    const exclude = new Set(params.excludeBusinessKeys ?? []);

    const fullCatalog = await loadCatalog();
    if (!fullCatalog.length) {
      throw new Error('No approved registry sources available for selection');
    }
    const catalog = filterCatalogForTopic(topicCategories, fullCatalog).filter(
      (s) => !exclude.has(s.businessKey),
    );
    if (!catalog.length) {
      throw new ValidationError(
        `No registry sources match categories: ${topicCategories.join(', ')}. Add sources in that category or refine the topic.`,
      );
    }

    let businessKeys: string[] = [];
    if (isLlmConfigured()) {
      try {
        businessKeys = validateSelection(
          await selectWithLlm(
            params.topicTitle,
            params.topicSummary,
            topicCategories,
            catalog,
          ),
          topicCategories,
          catalog,
        );
      } catch {
        businessKeys = [];
      }
    }
    if (!businessKeys.length) {
      businessKeys = selectWithHeuristics(
        params.topicTitle,
        params.topicSummary,
        topicCategories,
        catalog,
        maxSources,
      );
    } else {
      businessKeys = diversifyBusinessKeys(
        businessKeys,
        catalog,
        topicCategories,
        params.topicTitle,
        params.topicSummary,
        maxSources,
      );
    }

    if (!businessKeys.length) {
      throw new ValidationError(
        `No registry sources match categories: ${topicCategories.join(', ')}. Add sources in that category or refine the topic.`,
      );
    }

    businessKeys = businessKeys.slice(0, maxSources);
    businessKeys = filterGovernanceEligible(businessKeys, catalog);
    businessKeys = enforceTierMix(
      businessKeys,
      catalog,
      topicCategories,
      params.topicTitle,
      params.topicSummary,
      maxSources,
    );
    businessKeys = businessKeys.slice(0, maxSources);

    if (!businessKeys.length) {
      throw new ValidationError(
        `No registry sources match categories: ${topicCategories.join(', ')}. Add sources in that category or refine the topic.`,
      );
    }

    const selected = catalog.filter((c) => businessKeys.includes(c.businessKey));
    const primary = selected[0]!;
    const topicType = mapSourceTypeToTopicType(primary.sourceType, primary.sourceTier);
    const tierBreakdown = buildTierBreakdown(businessKeys, catalog);

    return {
      sourceIds: selected.map((s) => s.id),
      businessKeys: selected.map((s) => s.businessKey),
      topicType,
      topicCategories,
      tierBreakdown,
    };
  }

  async selectReplacement(params: {
    topicTitle: string;
    topicSummary?: string | null;
    topicCategories: ContentCategory[];
    excludeBusinessKeys: string[];
  }): Promise<SourceCatalogEntry | null> {
    const fullCatalog = await loadCatalog();
    const catalog = filterCatalogForTopic(params.topicCategories, fullCatalog).filter(
      (s) => !params.excludeBusinessKeys.includes(s.businessKey),
    );
    if (!catalog.length) return null;

    const text = `${params.topicTitle} ${params.topicSummary ?? ''}`;
    const ranked = catalog
      .map((s) => ({ s, score: scoreSource(text, params.topicCategories, s) }))
      .sort((a, b) => b.score - a.score);

    return ranked[0]?.s ?? null;
  }
}

export const sourceSelectionService = new SourceSelectionService();
