import { describe, expect, test } from 'bun:test';
import {
  BLOG_DRAFT_TARGET_MAX_WORDS,
  BLOG_DRAFT_TARGET_MIN_WORDS,
  computeReadTimeFromBody,
  countReadableWords,
  estimateReadMinutes,
  formatReadTime,
} from '../draft-meta';

describe('draft-meta', () => {
  test('counts words excluding source lines', () => {
    const body = `# Title

> **INTRO** — Short lead.

First paragraph with about ten readable words here.

> **Source:** IRS — "quote" <!--bae:S1-->

Second paragraph adds five more words total.`;
    expect(countReadableWords(body)).toBeGreaterThan(15);
  });

  test('formats read time from word count', () => {
    expect(formatReadTime(0)).toBe('1 min read');
    expect(formatReadTime(250)).toBe('2 min read');
    expect(formatReadTime(1000)).toBe('5 min read');
    expect(estimateReadMinutes(1000)).toBe(5);
  });

  test('computeReadTimeFromBody returns dynamic label', () => {
    const long = 'word '.repeat(400);
    expect(computeReadTimeFromBody(long)).toBe('2 min read');
  });

  test('counts toward medium-article target range', () => {
    const medium = 'tax '.repeat(900);
    const count = countReadableWords(medium);
    expect(count).toBeGreaterThanOrEqual(BLOG_DRAFT_TARGET_MIN_WORDS);
    expect(count).toBeLessThanOrEqual(BLOG_DRAFT_TARGET_MAX_WORDS);
  });
});
