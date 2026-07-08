import { describe, expect, test } from 'bun:test';
import { pickWorkPacketActorNames } from '../work-packet-actors';

describe('pickWorkPacketActorNames', () => {
  test('uses reviewer userName and OWNER_CPA fallback approver', () => {
    const result = pickWorkPacketActorNames({
      reviewerUserName: 'Alex Reviewer',
      ownerCpaName: 'Jordan CPA',
    });
    expect(result.reviewerName).toBe('Alex Reviewer');
    expect(result.approverName).toBe('Jordan CPA');
  });

  test('prefers latest approval record approver over OWNER_CPA', () => {
    const result = pickWorkPacketActorNames({
      reviewerUserName: 'Alex Reviewer',
      latestApproverName: 'Prior Approver',
      ownerCpaName: 'Jordan CPA',
    });
    expect(result.approverName).toBe('Prior Approver');
  });

  test('falls back to env defaults when names missing', () => {
    const result = pickWorkPacketActorNames({});
    expect(result.reviewerName).toBe('Priya Sharma');
    expect(result.approverName).toBe('Marcus Thompson');
  });
});
