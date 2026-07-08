/**
 * Seed ASR registry sources from matrix data (Sheet 03).
 * Authoritative source: docs/DTE Ecosystem Approved Source Registry Matrix v1.xlsx
 * Fallback: prisma/data/source-registry-matrix.ts (must be synced via sync-registry-from-xlsx.ts)
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { PrismaClient } from '@prisma/client';
import {
  SOURCE_REGISTRY_MATRIX,
  SOURCE_REGISTRY_COUNT,
  type RegistrySourceRow,
} from './data/source-registry-matrix';
import { ensureAuthorityForSource } from '../src/modules/bae/services/authority-source.service';

const MATRIX_XLSX_PATH = join(
  process.cwd(),
  'docs',
  'DTE Ecosystem Approved Source Registry Matrix v1.xlsx',
);

function normalizeTier(tier: string): string {
  return tier.replace(/^Tier\s*/i, 'T').trim();
}

function normalizeJurisdiction(j: string): string {
  const u = j.toUpperCase();
  if (u.includes('FEDERAL')) return 'FEDERAL';
  if (u.includes('GEORGIA')) return 'GEORGIA';
  if (u.includes('STATE')) return 'STATE_SPECIFIC';
  if (u.includes('INTERNAL')) return 'INTERNAL_ONLY';
  if (u.includes('INTERNATIONAL')) return 'INTERNATIONAL';
  return j.split('/')[0]?.trim().toUpperCase().replace(/\s+/g, '_') ?? 'NOT_APPLICABLE';
}

function inferSourceType(tier: string, sourceClass: string): string {
  const t = normalizeTier(tier);
  if (t === 'T1' && /irs/i.test(sourceClass)) return 'IRS';
  if (t === 'T1') return 'GOVERNMENT_ANNOUNCEMENT';
  if (t === 'T5') return 'FINANCIAL_NEWS';
  if (t === 'T0') return 'INTERNAL_MANUAL_TOPIC';
  if (/economic/i.test(sourceClass)) return 'ECONOMIC_REPORT';
  if (/news/i.test(sourceClass)) return 'FINANCIAL_NEWS';
  if (/thought/i.test(sourceClass)) return 'BUSINESS_ARTICLE';
  return 'GOVERNMENT_ANNOUNCEMENT';
}

function inferReliability(tier: string): string {
  const n = Number.parseInt(normalizeTier(tier).replace('T', ''), 10);
  if (n <= 1) return 'PRIMARY';
  if (n <= 4) return 'HIGH';
  return 'MODERATE';
}

function domainUseShort(raw: string): string {
  if (/GES primary/i.test(raw)) return 'GES';
  if (/PAP/i.test(raw)) return 'PAP';
  return 'BAE';
}

function mapExcelRow(r: Record<string, string>): RegistrySourceRow | null {
  const businessKey = r['Source ID']?.trim();
  if (!businessKey?.startsWith('ASR-')) return null;

  const sourceTier = normalizeTier(r['Tier'] ?? 'T1');
  const sourceClass = (r['Source Class'] ?? 'Registry').trim();
  const primaryUrl = (r['Primary URL / Domain'] ?? r['Primary URL'] ?? '').trim();

  if (!primaryUrl) {
    console.warn(`[Registry Seed] ${businessKey} missing Primary URL — skipped`);
    return null;
  }

  return {
    businessKey,
    sourceName: (r['Source Name'] ?? businessKey).trim(),
    sourceTier,
    sourceClass,
    primaryUrl,
    jurisdiction: normalizeJurisdiction(r['Jurisdiction'] ?? 'FEDERAL'),
    sourceOwner: (r['Source Owner'] ?? 'Unknown').trim(),
    domainUse: domainUseShort(r['Domain Use'] ?? 'BAE'),
    permittedUse: (r['Permitted Use'] ?? '').trim(),
    prohibitedUse: (r['Prohibited Use'] ?? '').trim(),
    freshnessCadence: (r['Freshness Cadence'] ?? 'MONTHLY').trim(),
    riskLevel: (r['Risk Level'] ?? 'MEDIUM').toUpperCase(),
    approvalState: (r['Approval State'] ?? 'APPROVED').toUpperCase(),
    sourceType: inferSourceType(r['Tier'] ?? '', sourceClass),
    sourceReliabilityLevel: inferReliability(r['Tier'] ?? 'T1'),
  };
}

async function loadFromXlsx(): Promise<RegistrySourceRow[] | null> {
  if (!existsSync(MATRIX_XLSX_PATH)) {
    return null;
  }

  try {
    const XLSX = await import('xlsx');
    const workbook = XLSX.readFile(MATRIX_XLSX_PATH);
    const sheet =
      workbook.Sheets['03 Source Registry'] ??
      workbook.Sheets['Sheet03'] ??
      workbook.Sheets[workbook.SheetNames[2] ?? ''];

    if (!sheet) {
      console.warn('[Registry Seed] xlsx found but Sheet 03 missing — using embedded matrix');
      return null;
    }

    const rawRows = XLSX.utils.sheet_to_json<Record<string, string>>(sheet);
    const mapped = rawRows
      .map(mapExcelRow)
      .filter((r): r is RegistrySourceRow => r !== null)
      .sort((a, b) => a.businessKey.localeCompare(b.businessKey, undefined, { numeric: true }));

    if (!mapped.length) {
      console.warn('[Registry Seed] xlsx returned 0 usable rows — using embedded matrix');
      return null;
    }

    console.log(`[Registry Seed] Loaded ${mapped.length} sources from Excel Sheet 03`);
    return mapped;
  } catch (err) {
    console.warn('[Registry Seed] xlsx import failed — using embedded matrix', err);
    return null;
  }
}

export async function seedSourceRegistry(prisma: PrismaClient): Promise<void> {
  console.log('\n[Registry Seed] Loading ASR sources...');

  const fromExcel = await loadFromXlsx();
  const rows = fromExcel ?? SOURCE_REGISTRY_MATRIX;

  if (rows.length !== SOURCE_REGISTRY_COUNT && !fromExcel) {
    console.warn(
      `[Registry Seed] Embedded matrix count ${SOURCE_REGISTRY_COUNT} — seeding ${rows.length} rows`,
    );
  }

  let upserted = 0;
  for (const entry of rows) {
    await prisma.source.upsert({
      where: { businessKey: entry.businessKey },
      update: {
        sourceName: entry.sourceName,
        sourceType: entry.sourceType,
        sourceUrl: entry.primaryUrl,
        primaryUrl: entry.primaryUrl,
        sourceClassification: entry.sourceClass,
        sourceReliabilityLevel: entry.sourceReliabilityLevel,
        sourceSummary: `${entry.sourceName} — ${entry.sourceClass} (${entry.businessKey})`,
        sourceTier: entry.sourceTier,
        approvalState: entry.approvalState,
        riskLevel: entry.riskLevel,
        domainUse: entry.domainUse,
        freshnessCadence: entry.freshnessCadence,
        permittedUse: entry.permittedUse,
        prohibitedUse: entry.prohibitedUse,
        jurisdictionScope: entry.jurisdiction,
      },
      create: {
        businessKey: entry.businessKey,
        sourceName: entry.sourceName,
        sourceType: entry.sourceType,
        sourceUrl: entry.primaryUrl,
        primaryUrl: entry.primaryUrl,
        sourceClassification: entry.sourceClass,
        sourceReliabilityLevel: entry.sourceReliabilityLevel,
        sourceSummary: `${entry.sourceName} — ${entry.sourceClass} (${entry.businessKey})`,
        sourceTier: entry.sourceTier,
        approvalState: entry.approvalState,
        riskLevel: entry.riskLevel,
        domainUse: entry.domainUse,
        freshnessCadence: entry.freshnessCadence,
        permittedUse: entry.permittedUse,
        prohibitedUse: entry.prohibitedUse,
        jurisdictionScope: entry.jurisdiction,
        freshnessStatus: 'CURRENT',
        contradictionStatus: 'NOT_REVIEWED',
      },
    });
    const row = await prisma.source.findUnique({ where: { businessKey: entry.businessKey } });
    if (row) {
      await ensureAuthorityForSource(row);
    }
    upserted += 1;
  }

  const activeKeys = new Set(rows.map((r) => r.businessKey));
  const retired = await prisma.source.updateMany({
    where: {
      AND: [
        { businessKey: { startsWith: 'ASR-' } },
        { businessKey: { notIn: [...activeKeys] } },
      ],
    },
    data: { approvalState: 'RETIRED' },
  });
  if (retired.count > 0) {
    console.log(`[Registry Seed] ✓ Retired ${retired.count} ASR source(s) no longer in Sheet 03`);
  }

  console.log(`[Registry Seed] ✓ ${upserted} ASR registry sources upserted (URLs from ${fromExcel ? 'Excel' : 'embedded matrix'})`);
}
