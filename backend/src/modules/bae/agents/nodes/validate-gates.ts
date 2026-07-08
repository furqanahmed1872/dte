import { gatesEvaluationService } from '../../services/gates-evaluation.service';
import type { SourceIntelligenceGraphState } from '../graph-state';

export async function validateGatesNode(
  state: SourceIntelligenceGraphState,
): Promise<Partial<SourceIntelligenceGraphState>> {
  if (state.status === 'BLOCKED') return {};

  const gateFailures = gatesEvaluationService.evaluateAll({
    sources: state.sources,
    fetchLogs: state.fetchLogs,
    excerptCount: state.excerpts.length,
    claims: state.claims,
  });

  if (gateFailures.length) {
    return {
      gateFailures,
      status: 'PARTIAL',
      blockedReason: gateFailures.join('; '),
    };
  }

  return { status: 'COMPLETED', gateFailures: [] };
}
