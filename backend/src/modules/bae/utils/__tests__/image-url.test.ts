import { describe, expect, it } from 'bun:test';
import { extractBlogImageS3KeyFromUrl } from '../image-url';

const ASSET = '9d67b04f-5e46-43f4-ae9a-8a4cbf47ffef';

describe('extractBlogImageS3KeyFromUrl', () => {
  it('extracts hero key from rustfs URL', () => {
    const url = `https://rustfs.devlinesolutions.cloud/dte/bae/blog-images/${ASSET}/v1.jpg`;
    expect(extractBlogImageS3KeyFromUrl(url, ASSET)).toBe(`bae/blog-images/${ASSET}/v1.jpg`);
  });

  it('extracts body key preserving version folder', () => {
    const url = `https://rustfs.devlinesolutions.cloud/dte/bae/blog-images/${ASSET}/v1/body-1.jpg`;
    expect(extractBlogImageS3KeyFromUrl(url, ASSET)).toBe(
      `bae/blog-images/${ASSET}/v1/body-1.jpg`,
    );
  });

  it('returns null for placeholder URLs', () => {
    expect(
      extractBlogImageS3KeyFromUrl('https://cdn.example.com/blog/hero.jpg', ASSET),
    ).toBeNull();
  });
});
