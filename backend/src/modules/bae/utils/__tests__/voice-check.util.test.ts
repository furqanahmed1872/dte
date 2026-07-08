import { describe, expect, test } from 'bun:test';
import {
  acknowledgeVoiceFlags,
  hasBlockingVoiceFlags,
  scanVoiceHeuristicFlags,
} from '../voice-check.util';

describe('scanVoiceHeuristicFlags', () => {
  test('does not flag educational process wording with guarantee', () => {
    const body =
      'Taxpayers should actively engage with these changes to guarantee accurate filing.';
    expect(scanVoiceHeuristicFlags(body)).toEqual([]);
  });

  test('flags marketing guarantee promises', () => {
    const body = 'We guarantee you will save thousands on your tax bill.';
    const flags = scanVoiceHeuristicFlags(body);
    expect(flags.some((f) => /guarantee/i.test(f.original))).toBe(true);
  });

  test('flags urgency phrases', () => {
    const body = "Act now before it's too late to claim this credit.";
    const flags = scanVoiceHeuristicFlags(body);
    expect(flags.length).toBeGreaterThanOrEqual(2);
  });

  test('allows compliance you must when tied to filing actions', () => {
    const body = 'You must file Form 1040 by the April deadline.';
    expect(scanVoiceHeuristicFlags(body)).toEqual([]);
  });

  test('flags pressure-driven you must outside filing context', () => {
    const body = 'You must update your information to prevent delays in processing.';
    const flags = scanVoiceHeuristicFlags(body);
    expect(flags.some((f) => /you must/i.test(f.original))).toBe(true);
  });
});

describe('hasBlockingVoiceFlags', () => {
  test('blocks flagged items until acknowledged', () => {
    const voiceCheck = {
      status: 'FLAGGED' as const,
      summary: 'Flagged',
      flags: [{ original: 'act now', reason: 'urgency', revised: 'soon' }],
    };
    expect(hasBlockingVoiceFlags(voiceCheck)).toBe(true);

    const acknowledged = acknowledgeVoiceFlags(voiceCheck, '2026-06-22T00:00:00.000Z');
    expect(hasBlockingVoiceFlags(acknowledged)).toBe(false);
  });
});
