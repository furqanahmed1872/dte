import { describe, expect, test } from 'bun:test';
import {
  buildRetryJobPayload,
  isRecoverableDraftBlockReason,
  resolveDraftRetryMinGroundingPct,
  shouldAutoRetryDraftJob,
} from '../draft-retry.policy';

describe('isRecoverableDraftBlockReason', () => {
  test('treats grounding failures as recoverable', () => {
    expect(
      isRecoverableDraftBlockReason(
        'Draft failed grounding check (33% of source fragments match excerpts; need ≥60%)',
      ),
    ).toBe(true);
  });

  test('treats length and similarity failures as recoverable', () => {
    expect(isRecoverableDraftBlockReason('Draft failed BAE blog validation (too short)')).toBe(true);
    expect(isRecoverableDraftBlockReason('regenerated draft too similar to previous version')).toBe(
      true,
    );
  });

  test('rejects non-recoverable errors', () => {
    expect(isRecoverableDraftBlockReason('OpenRouter 402 Insufficient credits')).toBe(false);
    expect(isRecoverableDraftBlockReason('Reviewer required')).toBe(false);
  });
});

describe('shouldAutoRetryDraftJob', () => {
  test('allows retry below max attempts for grounding', () => {
    expect(
      shouldAutoRetryDraftJob(1, 'Draft failed grounding check (33%; need ≥60%)'),
    ).toBe(true);
  });

  test('blocks retry at max attempts', () => {
    expect(
      shouldAutoRetryDraftJob(3, 'Draft failed grounding check (33%; need ≥60%)'),
    ).toBe(false);
  });
});

describe('buildRetryJobPayload', () => {
  test('increments draftRetryAttempt and stores grounding', () => {
    const next = buildRetryJobPayload(
      { contentType: 'BLOG', regenerate: false, refetchSources: false },
      {
        attemptCount: 1,
        blockedReason: 'Draft failed grounding check (33%)',
        groundingPct: 33,
      },
    );

    expect(next.draftRetryAttempt).toBe(2);
    expect(next.lastGroundingPct).toBe(33);
    expect(next.regenerate).toBe(false);
    expect(next.refetchSources).toBe(false);
  });

  test('preserves regenerate flag on retry', () => {
    const next = buildRetryJobPayload(
      {
        contentType: 'BLOG',
        regenerate: true,
        refetchSources: true,
        contentAssetId: 'asset-1',
      },
      {
        attemptCount: 1,
        blockedReason: 'Draft failed grounding check (33%)',
        groundingPct: 33,
      },
    );

    expect(next.regenerate).toBe(true);
    expect(next.contentAssetId).toBe('asset-1');
  });

  test('refetches sources on final retry attempt', () => {
    const next = buildRetryJobPayload(
      { contentType: 'BLOG', regenerate: false, refetchSources: false },
      {
        attemptCount: 2,
        blockedReason: 'Draft failed grounding check (40%)',
        groundingPct: 40,
      },
    );

    expect(next.draftRetryAttempt).toBe(3);
    expect(next.refetchSources).toBe(true);
  });
});

describe('resolveDraftRetryMinGroundingPct', () => {
  test('lowers threshold on later attempts', () => {
    expect(resolveDraftRetryMinGroundingPct(1)).toBeGreaterThan(resolveDraftRetryMinGroundingPct(3));
  });
});
