/// <reference types="bun-types" />
import { describe, expect, test } from 'bun:test';
import { buildPublishedBlogPayload } from '../blog-post.builder';
import { parseBlogMarkdownToPost, slugifyTitle } from '../blog-post.parser';
import type { PapArticleDetailDto } from '../../models/article-publish.types';

const TEMPLATE_MARKDOWN = `---
slug: tax-return-ready-framework
title: What Makes a Tax Return Ready to File? A CPA's Framework
excerpt: A practical CPA framework for knowing when your return is truly ready to file.
category: Tax Planning & Strategy
date: June 12, 2026
author: Derek Grills, PhD, CPA, CGFM
authorThumb: /speakers/podcast-1.jpg
authorImage: /speakers/podcast-1.jpg
authorBio: Derek Grills leads Peach State CPA.
image: /assets/images/blogs/blog-placeholder.jpg
readTime: 5 min read
tags:
  - Tax Planning
  - Business Growth
---

# What Makes a Tax Return Ready to File? A CPA's Framework

> **INTRO** — Filing readiness is about evidence, not optimism.

Opening hook paragraph for readers.

---

## Key Takeaways

- First bullet takeaway
- Second bullet takeaway

---

## Quote

> "Readiness means reconciled books and documented deductions."
>
> — Derek Grills, PhD, CPA, CGFM
`;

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
  body: TEMPLATE_MARKDOWN,
  ctaText: 'Integration Test CTA',
  destinationUrl: 'https://peachstatecpa.com/resources/ga-tax-checklist',
  trackingCode: 'BAE-CTA-TAX-2025-REPORT-001',
  approvalId: '759edcb5-8107-4d59-9496-3f157be33b9c',
};

describe('slugifyTitle', () => {
  test('creates url-safe slug', () => {
    expect(slugifyTitle('Tax 2025 Report')).toBe('tax-2025-report');
  });
});

describe('parseBlogMarkdownToPost', () => {
  test('maps template markdown to Website BlogPost JSON', () => {
    const post = parseBlogMarkdownToPost(TEMPLATE_MARKDOWN, {
      title: 'Fallback title',
      publishedAt: new Date('2026-06-27T12:00:00.000Z'),
    });

    expect(post.slug).toBe('tax-return-ready-framework');
    expect(post.title).toContain('Tax Return Ready');
    expect(post.excerpt).toContain('CPA framework');
    expect(post.category).toBe('Tax Planning & Strategy');
    expect(post.intro).toContain('Filing readiness');
    expect(post.intro).toContain('Opening hook');
    expect(post.sections[0]?.list).toEqual(['First bullet takeaway', 'Second bullet takeaway']);
    expect(post.sections[1]?.quote?.author).toContain('Derek Grills');
    expect(post.tags).toEqual(['Tax Planning', 'Business Growth']);
  });

  test('falls back when frontmatter is missing', () => {
    const post = parseBlogMarkdownToPost('## Overview\n\nTax landscape for 2025.', {
      title: 'Tax 2025 Report',
      seoCluster: 'georgia-small-business-tax',
      publishedAt: new Date('2026-06-27T12:00:00.000Z'),
    });

    expect(post.slug).toBe('tax-2025-report');
    expect(post.category).toBe('Tax Planning & Strategy');
    expect(post.author).toContain('Derek Grills');
    expect(post.sections[0]?.heading).toBe('Overview');
  });

  test('reads absolute image URL from frontmatter', () => {
    const markdown = TEMPLATE_MARKDOWN.replace(
      'image: /assets/images/blogs/blog-placeholder.jpg',
      'image: https://cdn.example.com/bae/blog-images/asset/v1.jpg',
    );

    const post = parseBlogMarkdownToPost(markdown, {
      title: 'Fallback title',
      publishedAt: new Date('2026-06-27T12:00:00.000Z'),
    });

    expect(post.image).toBe('https://cdn.example.com/bae/blog-images/asset/v1.jpg');
  });
});

describe('buildPublishedBlogPayload', () => {
  test('returns Website BlogPost shape with contentJsonString and hero image', () => {
    const payload = buildPublishedBlogPayload(
      sampleArticle,
      new Date('2026-06-27T12:00:00.000Z'),
      {
        heroImageUrl: 'https://rustfs.example.com/bae/blog-images/asset/v1.jpg',
        images: [
          {
            imageUrl: 'https://rustfs.example.com/bae/blog-images/asset/v1.jpg',
            altText: 'Hero image',
            description: 'Hero image description',
            tags: ['hero', 'sales-tax'],
            placementKey: 'hero',
            sortOrder: 0,
          },
          {
            imageUrl: 'https://rustfs.example.com/bae/blog-images/asset/v1/body-1.jpg',
            altText: 'Deadline calendar',
            description: 'Supports filing deadline section',
            tags: ['deadlines'],
            placementKey: 'After section: Key Takeaways',
            sectionHeading: 'Key Takeaways',
            sortOrder: 1,
          },
        ],
      },
    );

    expect(payload.slug).toBe('tax-return-ready-framework');
    expect(payload.title).toContain('Tax Return Ready');
    expect(payload.intro).toBeTruthy();
    expect(payload.image).toBe('https://rustfs.example.com/bae/blog-images/asset/v1.jpg');
    expect(payload.tags).toContain('sales-tax');
    expect(payload.sections[0]?.image?.url).toContain('body-1.jpg');
    expect(Array.isArray(payload.sections)).toBe(true);
    expect(typeof payload.contentJsonString).toBe('string');
    const parsed = JSON.parse(payload.contentJsonString) as {
      markdown: string;
      images: Array<{ placementKey?: string }>;
      version: number;
    };
    expect(parsed.version).toBe(1);
    expect(parsed.markdown).toContain('Key Takeaways');
    expect(parsed.images[0]?.placementKey).toBe('hero');
  });
});
