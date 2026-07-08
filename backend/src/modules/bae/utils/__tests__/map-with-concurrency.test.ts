import { describe, expect, test } from 'bun:test';
import { mapWithConcurrency } from '../map-with-concurrency';

describe('mapWithConcurrency', () => {
  test('preserves order with concurrency > 1', async () => {
    const items = [1, 2, 3, 4, 5];
    const results = await mapWithConcurrency(items, 3, async (n) => {
      await new Promise((r) => setTimeout(r, (5 - n) * 2));
      return n * 10;
    });
    expect(results).toEqual([10, 20, 30, 40, 50]);
  });

  test('handles empty input', async () => {
    const results = await mapWithConcurrency([], 4, async () => 1);
    expect(results).toEqual([]);
  });
});
