import type { ExtractedClaim } from '../agents/nodes/claim-extraction';
import type { SourceFetchLogDto } from '../models/source-intelligence.types';
import type { GovernanceSource } from './tier-governance.service';
import { isUsableExcerpt } from '../utils/excerpt';

/** Content Authority Standard — gates 1–3 (BAE 02) */
export class GatesEvaluationService {
  /** Gate 1 — Source Intake: registered + tier assigned */
  evaluateGate1(sources: GovernanceSource[]): string[] {
    const failures: string[] = [];
    for (const source of sources) {
      if (!source.businessKey?.startsWith('ASR-')) {
        failures.push(`Gate 1: ${source.businessKey ?? 'unknown'} not registered`);
      }
      if (!source.sourceTier) {
        failures.push(`Gate 1: ${source.businessKey ?? 'unknown'} missing tier`);
      }
    }
    return failures;
  }

  /** Gate 2 — Evidence Packet: fetch logs + usable excerpts exist */
  evaluateGate2(fetchLogs: SourceFetchLogDto[], excerptCount: number): string[] {
    const failures: string[] = [];
    if (!fetchLogs.length) {
      failures.push('Gate 2: No fetch logs on file');
    }
    const withExcerpts = fetchLogs.filter((l) => isUsableExcerpt(l.excerptText, l.fetchUrl));
    if (!withExcerpts.length) {
      failures.push('Gate 2: No successful fetches');
    }
    if (excerptCount === 0) {
      failures.push('Gate 2: No excerpts stored for LLM');
    }
    return failures;
  }

  /** Gate 3 — Claim Support: each claim has excerpt + sufficiency */
  evaluateGate3(claims: ExtractedClaim[], excerptCount = 0): string[] {
    const failures: string[] = [];
    if (!claims.length) {
      if (excerptCount >= 2) {
        return failures;
      }
      failures.push('Gate 3: No claims extracted');
      return failures;
    }
    for (const claim of claims) {
      if (!claim.excerpt?.trim()) {
        failures.push(`Gate 3: Claim ${claim.claimId} missing excerpt`);
      }
      if (claim.supportSufficiency === 'UNSUPPORTED') {
        failures.push(`Gate 3: Claim ${claim.claimId} unsupported`);
      }
    }
    return failures;
  }

  evaluateAll(params: {
    sources: GovernanceSource[];
    fetchLogs: SourceFetchLogDto[];
    excerptCount: number;
    claims: ExtractedClaim[];
  }): string[] {
    return [
      ...this.evaluateGate1(params.sources),
      ...this.evaluateGate2(params.fetchLogs, params.excerptCount),
      ...this.evaluateGate3(params.claims, params.excerptCount),
    ];
  }
}

export const gatesEvaluationService = new GatesEvaluationService();
