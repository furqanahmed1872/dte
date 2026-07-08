import { describe, expect, test } from 'bun:test';
import {
  checkDestinationUrlReachable,
  isDemoLiveDestinationUrl,
} from '../destination-url-verify';

describe('destination-url-verify', () => {
  test('isDemoLiveDestinationUrl treats peachstatecpa placeholder URLs as live', () => {
    expect(isDemoLiveDestinationUrl('https://peachstatecpa.com/blog')).toBe(true);
    expect(isDemoLiveDestinationUrl('https://peachstatecpa.com/broken-link')).toBe(false);
    expect(isDemoLiveDestinationUrl('https://invalid.example.com/page')).toBe(false);
  });

  test('checkDestinationUrlReachable falls back to demo live for peachstatecpa 404s', async () => {
    const status = await checkDestinationUrlReachable('https://peachstatecpa.com/blog');
    expect(status).toBe('live');
  });

  test('checkDestinationUrlReachable marks invalid hostnames broken', async () => {
    const status = await checkDestinationUrlReachable('https://invalid.example.com/page');
    expect(status).toBe('broken');
  });
});
