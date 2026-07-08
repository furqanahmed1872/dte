/// <reference types="bun-types" />
import { describe, expect, test } from 'bun:test';
import { buildArticlePublishedPayload } from '../article-publish-payload';
import type { PapArticleDetailDto } from '../../models/article-publish.types';

const sampleArticle: PapArticleDetailDto = {
  id: '581c8f1c-4c07-4eac-857a-08b296d273af',
  platformPackId: 'a545f189-d486-46c4-a711-d617eb273ec4',
  platform: 'BLOG',
  contentAssetId: '23c1e136-0fd2-433f-92d4-f083363b9ee7',
  title: 'Tax 2025 Report',
  status: 'PENDING',
  seoCluster: 'georgia-small-business-tax',
  ingestedAt: '2026-06-27T10:00:00.000Z',
  publishedAt: null,
  platformUrl: null,
  scheduledAt: null,
  sourceLabel: 'BAE',
  body: '# Tax 2025 Report\n\nSummary paragraph.',
  ctaText: 'CTA',
  destinationUrl: 'https://peachstatecpa.com/resources/ga-tax-checklist',
  trackingCode: 'BAE-CTA-TAX-2025-REPORT-001',
  approvalId: '759edcb5-8107-4d59-9496-3f157be33b9c',
};

describe('buildArticlePublishedPayload', () => {
  test('builds blog payload with slug', () => {
    const payload = buildArticlePublishedPayload(sampleArticle, new Date('2026-06-27T12:00:00.000Z'));
    expect(payload.slug).toBe('tax-2025-report');
    expect(payload.title).toContain('Tax 2025');
    expect(typeof payload.contentJsonString).toBe('string');
  });
});
