import { describe, expect, it } from 'bun:test';
import {
  ContentGenerationJobStatus,
  ContentGenerationJobStep,
  ContentGenerationJobType,
  isJobStepAtLeast,
} from '../../models/enums';

describe('isJobStepAtLeast', () => {
  it('orders pipeline steps for resume checks', () => {
    expect(isJobStepAtLeast(ContentGenerationJobStep.EVIDENCE_READY, ContentGenerationJobStep.DRAFTING)).toBe(
      false,
    );
    expect(isJobStepAtLeast(ContentGenerationJobStep.DRAFT_SAVED, ContentGenerationJobStep.DRAFTING)).toBe(
      true,
    );
    expect(
      isJobStepAtLeast(ContentGenerationJobStep.GENERATING_IMAGE, ContentGenerationJobStep.DRAFT_SAVED),
    ).toBe(true);
    expect(
      isJobStepAtLeast(ContentGenerationJobStep.ASSEMBLING, ContentGenerationJobStep.GENERATING_IMAGE),
    ).toBe(true);
  });
});

describe('job enums', () => {
  it('defines blog generate job type', () => {
    expect(ContentGenerationJobType.BLOG_GENERATE).toBe('bae.blog.generate');
  });

  it('includes terminal statuses', () => {
    expect(ContentGenerationJobStatus.COMPLETED).toBe('COMPLETED');
    expect(ContentGenerationJobStatus.QUEUED).toBe('QUEUED');
  });
});
