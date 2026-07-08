import { prisma } from '../../../lib/prisma';
import { FreshnessStatus } from '../models/enums';

const TIER_CADENCE_DAYS: Record<string, number> = {
  T0: 90,
  T1: 1,
  T2: 30,
  T3: 7,
  T4: 7,
  T5: 1,
  T6: 30,
  T7: 30,
};

const FRESHNESS_TIMEOUT_MS = Number(
  process.env.SOURCE_FRESHNESS_TIMEOUT_MS ?? process.env.SOURCE_FETCH_TIMEOUT_MS ?? 30_000,
);

/** 2xx/3xx = reachable. Many government sites block HEAD or respond slowly — try GET as fallback. */
export async function probeSourceUrl(url: string): Promise<boolean> {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (compatible; AEL-BAE-Freshness/1.0)',
    Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
  };

  for (const method of ['GET', 'HEAD'] as const) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FRESHNESS_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        method,
        signal: controller.signal,
        redirect: 'follow',
        headers,
      });
      if (response.status > 0 && response.status < 500) {
        return true;
      }
    } catch {
      // try next method
    } finally {
      clearTimeout(timeout);
    }
  }

  return false;
}

function freshnessAfterProbe(reachable: boolean, lastCheckedAt: Date | null, cadenceDays: number): string {
  if (!reachable) {
    return FreshnessStatus.STALE;
  }

  if (!lastCheckedAt) {
    return FreshnessStatus.CURRENT;
  }

  const ageDays = (Date.now() - lastCheckedAt.getTime()) / (1000 * 60 * 60 * 24);
  if (ageDays <= cadenceDays) return FreshnessStatus.CURRENT;
  if (ageDays <= cadenceDays * 2) return FreshnessStatus.AGING;
  return FreshnessStatus.STALE;
}

export async function runSourceFreshnessJob(): Promise<{ updated: number }> {
  const sources = await prisma.source.findMany({
    where: { businessKey: { startsWith: 'ASR-' } },
    select: { id: true, sourceTier: true, primaryUrl: true, sourceUrl: true, lastCheckedAt: true },
  });

  let updated = 0;
  for (const source of sources) {
    const url = source.primaryUrl ?? source.sourceUrl;
    const cadence = TIER_CADENCE_DAYS[source.sourceTier ?? 'T3'] ?? 30;
    const now = new Date();

    let reachable = true;
    if (url && !url.startsWith('internal://')) {
      reachable = await probeSourceUrl(url);
    }

    const freshnessStatus =
      url && !url.startsWith('internal://')
        ? reachable
          ? FreshnessStatus.CURRENT
          : freshnessAfterProbe(false, source.lastCheckedAt, cadence)
        : FreshnessStatus.NOT_APPLICABLE;

    await prisma.source.update({
      where: { id: source.id },
      data: {
        lastCheckedAt: reachable ? now : source.lastCheckedAt,
        freshnessStatus,
      },
    });

    const authority = await prisma.authoritySource.findUnique({ where: { sourceId: source.id } });
    if (authority) {
      await prisma.sourceFreshnessRecord.upsert({
        where: { businessKey: `SFR-${authority.businessKey}` },
        update: {
          freshnessStatus,
          freshnessDate: now,
          reviewDueDate: new Date(now.getTime() + cadence * 24 * 60 * 60 * 1000),
        },
        create: {
          businessKey: `SFR-${authority.businessKey}`,
          authoritySourceId: authority.id,
          freshnessDate: now,
          freshnessStatus,
          reviewDueDate: new Date(now.getTime() + cadence * 24 * 60 * 60 * 1000),
        },
      });
    }

    updated += 1;
  }

  return { updated };
}

let freshnessInterval: ReturnType<typeof setInterval> | null = null;

/** Register in-process daily freshness job (cron host = in-process for v1) */
export function registerSourceFreshnessJob(): void {
  if (process.env.SOURCE_FRESHNESS_JOB_ENABLED === 'false') return;
  if (freshnessInterval) return;

  const intervalMs = Number(process.env.SOURCE_FRESHNESS_INTERVAL_MS ?? 24 * 60 * 60 * 1000);
  freshnessInterval = setInterval(() => {
    void runSourceFreshnessJob().catch((err) => {
      console.error('[SourceFreshnessJob] failed', err);
    });
  }, intervalMs);

  setTimeout(() => {
    void runSourceFreshnessJob().catch((err) => {
      console.error('[SourceFreshnessJob] initial run failed', err);
    });
  }, 10_000);
}
