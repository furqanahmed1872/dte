/**
 * Regenerate source-registry-matrix.ts from the authoritative Excel workbook.
 * Run: bun run prisma/scripts/sync-registry-from-xlsx.ts
 */

import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deriveSourceCategories } from '../../src/modules/bae/utils/source-categories';

const MATRIX_XLSX_PATH = join(
  process.cwd(),
  'docs',
  'DTE Ecosystem Approved Source Registry Matrix v1.xlsx',
);
const OUTPUT_PATH = join(process.cwd(), 'prisma', 'data', 'source-registry-matrix.ts');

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
  if (t === 'T1' && /irs/i.test(sourceClass + '')) return 'IRS';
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

function escapeStr(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function domainUseShort(raw: string): string {
  if (/GES primary/i.test(raw)) return 'GES';
  if (/PAP/i.test(raw)) return 'PAP';
  return 'BAE';
}

async function main() {
  if (!existsSync(MATRIX_XLSX_PATH)) {
    console.error(`Missing workbook: ${MATRIX_XLSX_PATH}`);
    process.exit(1);
  }

  const XLSX = await import('xlsx');
  const workbook = XLSX.readFile(MATRIX_XLSX_PATH);
  const sheet =
    workbook.Sheets['03 Source Registry'] ??
    workbook.Sheets['Sheet03'] ??
    workbook.Sheets[workbook.SheetNames[2] ?? ''];

  if (!sheet) {
    console.error('Sheet 03 Source Registry not found');
    process.exit(1);
  }

  const rawRows = XLSX.utils.sheet_to_json<Record<string, string>>(sheet);
  const rows = rawRows
    .filter((r) => (r['Source ID'] ?? '').startsWith('ASR-'))
    .sort((a, b) => a['Source ID']!.localeCompare(b['Source ID']!, undefined, { numeric: true }));

  if (!rows.length) {
    console.error('No ASR rows in Sheet 03');
    process.exit(1);
  }

  const entries = rows.map((r) => {
    const businessKey = r['Source ID']!.trim();
    const sourceTier = normalizeTier(r['Tier'] ?? 'T1');
    const sourceClass = (r['Source Class'] ?? 'Registry').trim();
    const sourceName = (r['Source Name'] ?? businessKey).trim();
    const primaryUrl = (r['Primary URL / Domain'] ?? r['Primary URL'] ?? '').trim();
    const jurisdiction = normalizeJurisdiction(r['Jurisdiction'] ?? 'FEDERAL');
    const sourceOwner = (r['Source Owner'] ?? 'Unknown').trim();
    const domainUse = domainUseShort(r['Domain Use'] ?? 'BAE');
    const permittedUse = (r['Permitted Use'] ?? '').trim();
    const prohibitedUse = (r['Prohibited Use'] ?? '').trim();
    const freshnessCadence = (r['Freshness Cadence'] ?? 'MONTHLY').trim();
    const riskLevel = (r['Risk Level'] ?? 'MEDIUM').toUpperCase();
    const approvalState = (r['Approval State'] ?? 'APPROVED').toUpperCase();
    const sourceType = inferSourceType(r['Tier'] ?? '', sourceClass);
    const sourceReliabilityLevel = inferReliability(r['Tier'] ?? 'T1');
    const contentCategories = deriveSourceCategories({
      sourceTier,
      sourceClass,
      sourceType,
      sourceName,
      permittedUse,
    });

    return {
      businessKey,
      sourceName,
      sourceTier,
      sourceClass,
      primaryUrl,
      jurisdiction,
      sourceOwner,
      domainUse,
      permittedUse,
      prohibitedUse,
      freshnessCadence,
      riskLevel,
      approvalState,
      sourceType,
      sourceReliabilityLevel,
      contentCategories,
    };
  });

  const tierComments: Record<string, string> = {
    T0: 'Client Evidence',
    T1: 'Primary Tax/Legal Authority',
    T2: 'Professional Standards',
    T3: 'Regulatory/Economic Data',
    T4: 'Technical Research',
    T5: 'News',
    T6: 'Thought Leadership',
    T7: 'Platform/Governance',
  };

  const lines: string[] = [
    `/**`,
    ` * DTE Approved Source Registry — Sheet 03 (${entries.length} sources)`,
    ` * AUTO-GENERATED from: docs/DTE Ecosystem Approved Source Registry Matrix v1.xlsx`,
    ` * contentCategories — agent routing (tax, education, news, etc.)`,
    ` * Regenerate: bun run prisma/scripts/sync-registry-from-xlsx.ts`,
    ` */`,
    ``,
    `export type RegistrySourceRow = {`,
    `  businessKey: string;`,
    `  sourceName: string;`,
    `  sourceTier: string;`,
    `  sourceClass: string;`,
    `  primaryUrl: string;`,
    `  jurisdiction: string;`,
    `  sourceOwner: string;`,
    `  domainUse: string;`,
    `  permittedUse: string;`,
    `  prohibitedUse: string;`,
    `  freshnessCadence: string;`,
    `  riskLevel: string;`,
    `  approvalState: string;`,
    `  sourceType: string;`,
    `  sourceReliabilityLevel: string;`,
    `  contentCategories: string[];`,
    `};`,
    ``,
    `/** All approved registry sources — mirrors Excel Sheet 03 + agent categories */`,
    `export const SOURCE_REGISTRY_MATRIX: RegistrySourceRow[] = [`,
  ];

  let currentTier = '';
  for (const e of entries) {
    if (e.sourceTier !== currentTier) {
      currentTier = e.sourceTier;
      lines.push(`  // ${currentTier} — ${tierComments[currentTier] ?? currentTier}`);
    }
    lines.push(`  {`);
    lines.push(`    businessKey: '${escapeStr(e.businessKey)}',`);
    lines.push(`    sourceName: '${escapeStr(e.sourceName)}',`);
    lines.push(`    sourceTier: '${escapeStr(e.sourceTier)}',`);
    lines.push(`    sourceClass: '${escapeStr(e.sourceClass)}',`);
    lines.push(`    primaryUrl: '${escapeStr(e.primaryUrl)}',`);
    lines.push(`    jurisdiction: '${escapeStr(e.jurisdiction)}',`);
    lines.push(`    sourceOwner: '${escapeStr(e.sourceOwner)}',`);
    lines.push(`    domainUse: '${escapeStr(e.domainUse)}',`);
    lines.push(`    permittedUse: '${escapeStr(e.permittedUse)}',`);
    lines.push(`    prohibitedUse: '${escapeStr(e.prohibitedUse)}',`);
    lines.push(`    freshnessCadence: '${escapeStr(e.freshnessCadence)}',`);
    lines.push(`    riskLevel: '${escapeStr(e.riskLevel)}',`);
    lines.push(`    approvalState: '${escapeStr(e.approvalState)}',`);
    lines.push(`    sourceType: '${escapeStr(e.sourceType)}',`);
    lines.push(`    sourceReliabilityLevel: '${escapeStr(e.sourceReliabilityLevel)}',`);
    lines.push(
      `    contentCategories: [${e.contentCategories.map((c) => `'${c}'`).join(', ')}],`,
    );
    lines.push(`  },`);
  }

  lines.push(`];`);
  lines.push(``);
  lines.push(`export const SOURCE_REGISTRY_COUNT = SOURCE_REGISTRY_MATRIX.length;`);
  lines.push(``);

  writeFileSync(OUTPUT_PATH, lines.join('\n'));
  console.log(`✓ Wrote ${entries.length} sources to ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
