import { describe, expect, test } from 'bun:test';
import { resolveNextRegenerateVersion } from '../content-version.service';

describe('content-version policy', () => {
  test('resolveNextRegenerateVersion always appends after peak stored version', () => {
    expect(resolveNextRegenerateVersion(2, 1, 1)).toBe(3);
    expect(resolveNextRegenerateVersion(5, 2, 2)).toBe(6);
    expect(resolveNextRegenerateVersion(0, 1, 1)).toBe(2);
  });

  test('viewing older version does not reuse its number on regenerate', () => {
    expect(resolveNextRegenerateVersion(4, 1, 1)).toBe(5);
  });
});
