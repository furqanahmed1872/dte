import type { RegistryExcerpt } from '../models/topic-discovery.schema';
import type { TopicDiscoverySuggestion } from '../models/topic-discovery.schema';

const TIER_DISCOVERY_ROLE: Record<string, string> = {
  T0: 'Internal/manual — firm context',
  T1: 'Primary federal authority',
  T2: 'State / multi-state tax authority',
  T3: 'Accounting & audit standards',
  T4: 'Professional commentary',
  T5: 'Financial news (ideation signal only)',
  T6: 'Thought leadership (ideation signal only)',
};

/** Group fetched excerpts by tier for the LLM human message. */
export function buildTierGroupedDiscoveryContext(
  excerpts: RegistryExcerpt[],
  tiersScanned: string[],
): string {
  const byTier = new Map<string, RegistryExcerpt[]>();
  for (const e of excerpts) {
    const list = byTier.get(e.tier) ?? [];
    list.push(e);
    byTier.set(e.tier, list);
  }

  const sections: string[] = [
    `Scan covered tiers: ${tiersScanned.join(', ')}`,
    `Sources with usable excerpts: ${excerpts.length}`,
    '',
    'Derive topics ONLY from excerpt text below. Do not assume state, firm, or client segment unless the excerpt states it.',
  ];

  for (const tier of tiersScanned) {
    const items = byTier.get(tier);
    if (!items?.length) continue;

    sections.push('');
    sections.push(`### ${tier} — ${TIER_DISCOVERY_ROLE[tier] ?? 'Registry source'}`);

    for (const item of items) {
      const preview = item.excerpt.replace(/\s+/g, ' ').trim().slice(0, 1200);
      sections.push('');
      sections.push(`- businessKey: ${item.businessKey}`);
      sections.push(`  sourceName: ${item.sourceName}`);
      sections.push(`  url: ${item.fetchUrl}`);
      sections.push(`  excerpt: ${preview}`);
    }
  }

  return sections.join('\n');
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 4),
  );
}

function overlapScore(a: Set<string>, b: Set<string>): number {
  let n = 0;
  for (const w of a) {
    if (b.has(w)) n += 1;
  }
  return n;
}

/** Attach best-matching excerpt refs when the LLM omits or under-cites sources. */
export function enrichSuggestionSourceRefs(
  suggestions: TopicDiscoverySuggestion[],
  excerpts: RegistryExcerpt[],
): TopicDiscoverySuggestion[] {
  if (!excerpts.length) return suggestions;

  return suggestions.map((s) => {
    const existing = (s.sourceRefs ?? []).filter((ref) =>
      excerpts.some((e) => e.businessKey === ref.businessKey),
    );
    if (existing.length >= 1) {
      return { ...s, sourceRefs: existing };
    }

    const query = tokenize(`${s.title} ${s.summary} ${(s.categories ?? []).join(' ')}`);
    let best = excerpts[0]!;
    let bestScore = -1;

    for (const e of excerpts) {
      const score = overlapScore(query, tokenize(`${e.sourceName} ${e.excerpt}`));
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }

    return {
      ...s,
      sourceRefs: [
        {
          businessKey: best.businessKey,
          sourceName: best.sourceName,
          tier: best.tier,
        },
      ],
    };
  });
}
