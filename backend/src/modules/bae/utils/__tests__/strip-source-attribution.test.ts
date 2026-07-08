import { describe, expect, test } from 'bun:test';
import { stripSourceAttribution } from '../../utils/strip-source-attribution';

describe('stripSourceAttribution', () => {
  test('removes source blockquote lines', () => {
    const input = 'Intro paragraph.\n\n> **Source:** IRS.gov\n\nNext paragraph.';
    expect(stripSourceAttribution(input)).toBe('Intro paragraph.\n\nNext paragraph.');
  });

  test('removes evidence register section', () => {
    const input =
      'Body text.\n\n## Evidence Register\n\n- Claim one\n\n## Conclusion\n\nEnd.';
    expect(stripSourceAttribution(input)).toBe('Body text.\n\n## Conclusion\n\nEnd.');
  });
});
