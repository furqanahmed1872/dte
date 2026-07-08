import { prisma } from '../../../lib/prisma';

function authorityLevelForTier(tier: string | null | undefined): string {
  const n = Number.parseInt((tier ?? 'T5').replace('T', ''), 10);
  if (n <= 1) return 'LEVEL_1_PRIMARY';
  if (n <= 4) return 'LEVEL_2_PROFESSIONAL';
  return 'LEVEL_3_CONTEXTUAL';
}

type RegistrySource = {
  id: string;
  businessKey: string | null;
  sourceName: string;
  sourceType: string;
  sourceTier?: string | null;
  sourceReliabilityLevel?: string | null;
  jurisdictionScope?: string | null;
  primaryUrl?: string | null;
  sourceUrl?: string | null;
  permittedUse?: string | null;
  sourceSummary?: string | null;
};

/** Ensure every ASR registry source has an AuthoritySource profile for evidence packets. */
export async function ensureAuthorityForSource(source: RegistrySource) {
  const existing = await prisma.authoritySource.findUnique({ where: { sourceId: source.id } });
  if (existing) return existing;

  const businessKey = source.businessKey ?? `ASR-UNKNOWN-${source.id.slice(0, 8)}`;
  const akrKey = `AKR-${businessKey}`;
  const today = new Date();

  return prisma.authoritySource.upsert({
    where: { sourceId: source.id },
    update: {
      sourceName: source.sourceName,
      retrievalReference: source.primaryUrl ?? source.sourceUrl ?? '',
      sourceSummary: source.sourceSummary ?? source.permittedUse ?? source.sourceName,
    },
    create: {
      businessKey: akrKey,
      sourceId: source.id,
      sourceName: source.sourceName,
      sourceType: source.sourceType,
      authorityLevel: authorityLevelForTier(source.sourceTier),
      sourceReliabilityLevel: source.sourceReliabilityLevel ?? 'HIGH',
      jurisdictionScope: source.jurisdictionScope ?? 'FEDERAL',
      publicationDate: today,
      freshnessDate: today,
      retrievalReference: source.primaryUrl ?? source.sourceUrl ?? '',
      sourceSummary: source.sourceSummary ?? source.permittedUse ?? source.sourceName,
      sourceUseRestriction: `Registry ${businessKey} — CPA review required for publication`,
      workflowState: 'APPROVED',
      approvalState: 'APPROVED',
      synchronizationState: 'SYNCHRONIZED',
    },
  });
}

export async function backfillAuthorityForAllAsrSources(): Promise<number> {
  const sources = await prisma.source.findMany({
    where: {
      businessKey: { startsWith: 'ASR-' },
      approvalState: { not: 'RETIRED' },
    },
  });

  let created = 0;
  for (const source of sources) {
    const before = await prisma.authoritySource.findUnique({ where: { sourceId: source.id } });
    await ensureAuthorityForSource(source);
    if (!before) created += 1;
  }
  return created;
}
