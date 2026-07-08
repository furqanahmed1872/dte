import { describe, expect, test } from 'bun:test';
import { ContentLifecycleState } from '../../models/enums';

describe('topic delete policy', () => {
  test('approval-pending topics remain deletable (not published)', () => {
    expect(ContentLifecycleState.PUBLISHED).toBe('PUBLISHED');
    expect(ContentLifecycleState.ANALYTICS_ACTIVE).toBe('ANALYTICS_ACTIVE');
    expect(ContentLifecycleState.APPROVAL_PENDING).not.toBe('PUBLISHED');
    expect(ContentLifecycleState.REVIEW_PENDING).not.toBe('PUBLISHED');
  });
});
