import { describe, expect, test } from 'bun:test';
import { gatesEvaluationService } from '../gates-evaluation.service';

describe('GatesEvaluationService', () => {
  test('Gate 1 fails without ASR business key', () => {
    const failures = gatesEvaluationService.evaluateGate1([{ businessKey: 'INVALID', sourceTier: 'T1' }]);
    expect(failures.length).toBeGreaterThan(0);
  });

  test('Gate 2 fails without successful fetches', () => {
    const failures = gatesEvaluationService.evaluateGate2(
      [{ id: '1', topicId: 't', businessKey: 'ASR-T1-001', fetchUrl: 'u', contentType: 'HTML', fetchStatus: 'FAILED', fetchedAt: new Date().toISOString() }],
      0,
    );
    expect(failures.some((f) => f.includes('Gate 2'))).toBe(true);
  });

  test('Gate 3 flags unsupported claims', () => {
    const failures = gatesEvaluationService.evaluateGate3([
      { claimId: 'C1', claimText: 'x', excerpt: '', supportSufficiency: 'UNSUPPORTED' },
    ]);
    expect(failures.length).toBeGreaterThan(0);
  });

  test('Gate 3 passes with no claims when enough excerpts exist', () => {
    const failures = gatesEvaluationService.evaluateGate3([], 3);
    expect(failures).toEqual([]);
  });

  test('Gate 3 still fails with no claims and thin excerpts', () => {
    const failures = gatesEvaluationService.evaluateGate3([], 1);
    expect(failures.some((f) => f.includes('Gate 3'))).toBe(true);
  });
});
