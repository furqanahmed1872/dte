/// <reference types="bun-types" />
import { describe, expect, it } from 'bun:test';
import {
  ANALYTICS_PERIOD_DAYS,
  clickToLeadRatePct,
  currentWeekLabel,
  periodStart,
} from '../analytics-period';

describe('analytics-period', () => {
  it('uses a 7-day rolling window', () => {
    expect(ANALYTICS_PERIOD_DAYS).toBe(7);
  });

  it('formats ISO week label', () => {
    expect(currentWeekLabel(new Date('2025-07-16T12:00:00Z'))).toBe('2025-W29');
  });

  it('computes period start N days ago', () => {
    const now = new Date('2026-06-30T12:00:00Z');
    const start = periodStart(7, now);
    expect(start.toISOString()).toBe('2026-06-23T12:00:00.000Z');
  });

  it('computes click-to-lead rate as percentage', () => {
    expect(clickToLeadRatePct(127, 1)).toBe(0.79);
    expect(clickToLeadRatePct(0, 5)).toBe(0);
  });
});
