import { SourceTier } from '../models/enums';

export type DiscoverySourceRow = {
  id: string;
  businessKey: string;
  sourceName: string;
  sourceTier: string;
  primaryUrl: string | null;
  updatedAt: Date;
};

const ACTIVE_TIERS: SourceTier[] = [
  SourceTier.T0,
  SourceTier.T1,
  SourceTier.T2,
  SourceTier.T3,
  SourceTier.T4,
  SourceTier.T5,
  SourceTier.T6,
];

const SKIPPED_TIERS = new Set<string>([SourceTier.T7]);

function hostnameFromUrl(url: string | null | undefined): string | null {
  if (!url?.trim()) return null;
  try {
    return new URL(url).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return null;
  }
}

function groupByTier(sources: DiscoverySourceRow[]): Map<string, DiscoverySourceRow[]> {
  const map = new Map<string, DiscoverySourceRow[]>();
  for (const source of sources) {
    const tier = source.sourceTier;
    if (!tier || SKIPPED_TIERS.has(tier)) continue;
    const list = map.get(tier) ?? [];
    list.push(source);
    map.set(tier, list);
  }
  return map;
}

/**
 * Pick 1–2 representative approved sources per tier (T0–T6), capped at maxTotal.
 * Rotates by freshness (updatedAt desc) and prefers distinct hostnames per tier.
 */
export function sampleSourcesPerTier(
  sources: DiscoverySourceRow[],
  options?: { maxPerTier?: number; maxTotal?: number },
): { selected: DiscoverySourceRow[]; tiersScanned: string[] } {
  const maxPerTier = options?.maxPerTier ?? 2;
  const maxTotal = options?.maxTotal ?? Number(process.env.BAE_DISCOVERY_MAX_SOURCES ?? 14);
  const byTier = groupByTier(sources);
  const selected: DiscoverySourceRow[] = [];
  const tiersScanned: string[] = [];

  for (const tier of ACTIVE_TIERS) {
    if (selected.length >= maxTotal) break;
    const tierSources = byTier.get(tier);
    if (!tierSources?.length) continue;

    tiersScanned.push(tier);
    const ranked = [...tierSources].sort(
      (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime(),
    );

    const picked: DiscoverySourceRow[] = [];
    const hosts = new Set<string>();

    for (const source of ranked) {
      if (picked.length >= maxPerTier || selected.length + picked.length >= maxTotal) break;
      const host = hostnameFromUrl(source.primaryUrl);
      if (host && hosts.has(host) && picked.length > 0) continue;
      picked.push(source);
      if (host) hosts.add(host);
    }

    if (!picked.length && ranked[0]) {
      picked.push(ranked[0]);
    }

    selected.push(...picked);
  }

  return { selected: selected.slice(0, maxTotal), tiersScanned };
}
