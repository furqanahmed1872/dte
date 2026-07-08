import { beforeEach, describe, expect, mock, test } from 'bun:test';

let s3ObjectExists = false;

mock.module('../../../../lib/s3-client', () => ({
  getObjectStream: mock(async () => {
    if (!s3ObjectExists) {
      throw new Error('NoSuchKey');
    }
    return { Body: null };
  }),
}));

const {
  needsBlogImageGeneration,
  rewriteBlogImageS3KeyVersion,
  resolveBlogImageS3Key,
} = await import('../blog-image-s3');
const { isPlaceholderBlogImageUrl } = await import('../image-url');

const ASSET_ID = 'a690c78c-61ff-4957-a5e5-aa84fbaff48f';

describe('rewriteBlogImageS3KeyVersion', () => {
  test('rewrites v1 hero key to current version', () => {
    const key = `bae/blog-images/${ASSET_ID}/v1.jpg`;
    expect(rewriteBlogImageS3KeyVersion(key, ASSET_ID, 2)).toBe(
      `bae/blog-images/${ASSET_ID}/v2.jpg`,
    );
  });

  test('rewrites v1 body key to current version', () => {
    const key = `bae/blog-images/${ASSET_ID}/v1/body-2.jpg`;
    expect(rewriteBlogImageS3KeyVersion(key, ASSET_ID, 2)).toBe(
      `bae/blog-images/${ASSET_ID}/v2/body-2.jpg`,
    );
  });
});

describe('resolveBlogImageS3Key', () => {
  test('uses version-aware key when URL still points at older version', () => {
    const url = `https://media.peachstatecpa.com/bae/blog-images/${ASSET_ID}/v1/body-1.jpg`;
    const key = resolveBlogImageS3Key({
      imageUrl: url,
      contentAssetId: ASSET_ID,
      versionNumber: 2,
      fallbackKey: `bae/blog-images/${ASSET_ID}/v2/body-1.jpg`,
    });
    expect(key).toBe(`bae/blog-images/${ASSET_ID}/v2/body-1.jpg`);
  });
});

const CDN = 'https://media.peachstatecpa.com';

describe('needsBlogImageGeneration', () => {
  beforeEach(() => {
    s3ObjectExists = false;
  });

  test('returns true when DB URL is missing or placeholder', async () => {
    expect(await needsBlogImageGeneration({
      imageUrl: null,
      contentAssetId: ASSET_ID,
      versionNumber: 2,
      fallbackKey: `bae/blog-images/${ASSET_ID}/v2.jpg`,
    })).toBe(true);

    expect(await needsBlogImageGeneration({
      imageUrl: '/assets/images/blogs/blog-placeholder.jpg',
      contentAssetId: ASSET_ID,
      versionNumber: 2,
      fallbackKey: `bae/blog-images/${ASSET_ID}/v2.jpg`,
    })).toBe(true);
  });

  test('returns true when URL exists but S3 object is missing for current version', async () => {
    const url = `${CDN}/bae/blog-images/${ASSET_ID}/v1.jpg`;
    expect(isPlaceholderBlogImageUrl(url)).toBe(false);

    const needs = await needsBlogImageGeneration({
      imageUrl: url,
      contentAssetId: ASSET_ID,
      versionNumber: 2,
      fallbackKey: `bae/blog-images/${ASSET_ID}/v2.jpg`,
    });
    expect(needs).toBe(true);
  });

  test('returns false when S3 object exists for resolved version key', async () => {
    s3ObjectExists = true;
    const url = `${CDN}/bae/blog-images/${ASSET_ID}/v2.jpg`;
    const needs = await needsBlogImageGeneration({
      imageUrl: url,
      contentAssetId: ASSET_ID,
      versionNumber: 2,
      fallbackKey: `bae/blog-images/${ASSET_ID}/v2.jpg`,
    });
    expect(needs).toBe(false);
  });
});
