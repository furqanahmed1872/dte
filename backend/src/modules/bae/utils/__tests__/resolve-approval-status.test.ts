import { describe, expect, test } from 'bun:test';
import { resolveDisplayApprovalStatus } from '../resolve-approval-status';

describe('resolveDisplayApprovalStatus', () => {
  test('sent back follows topic status', () => {
    expect(
      resolveDisplayApprovalStatus({
        topicStatus: 'REVISION_REQUIRED',
        recordStatus: 'REVISION_REQUIRED',
      }),
    ).toBe('REVISION_REQUIRED');
  });

  test('after regenerate topic is approval pending', () => {
    expect(
      resolveDisplayApprovalStatus({
        topicStatus: 'APPROVAL_PENDING',
        recordStatus: 'PENDING',
      }),
    ).toBe('PENDING');
  });

  test('published item shows approved', () => {
    expect(
      resolveDisplayApprovalStatus({
        topicStatus: 'PUBLISHED',
        recordStatus: 'APPROVED',
      }),
    ).toBe('APPROVED');
  });
});
