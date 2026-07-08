import { describe, expect, it } from 'bun:test';
import { toDashboardStatusLabel } from '../dashboard-status';

describe('dashboard-status', () => {
  it('maps DRAFTING to Drafting label', () => {
    expect(toDashboardStatusLabel('DRAFTING')).toBe('Drafting');
  });

  it('maps REVIEW_PENDING to Source Review label', () => {
    expect(toDashboardStatusLabel('REVIEW_PENDING')).toBe('Source Review');
  });
});
