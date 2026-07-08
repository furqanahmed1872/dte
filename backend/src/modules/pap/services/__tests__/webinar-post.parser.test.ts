
import { describe, expect, test } from 'bun:test';
import { parseWebinarMarkdownToPost } from '../webinar-post.parser';

const SAMPLE_MD = `---
contentKind: webinar
title: Tax Planning 2026
slug: tax-planning-2026
featuredSpeaker: Derek
quoteAuthor: Derek
speakers:
  - name: Derek
    role: Risk Advisory Partner
    bio: Bio text
image: /assets/images/blogs/blog-placeholder.jpg
commonChallenges:
  - Reactive planning
quoteText: Tax planning should guide business strategy.
quoteAuthor: Derek
faqs:
  - question: Who should attend?
    answer: Business owners.
---

## About This Session

Intro paragraph for the session.

## Frequently Asked Questions

### Will I get the recording?

Yes, all registrants receive the recording within 48 hours.

### Is prior tax knowledge required?

No, this session is designed for non-accountants.
`;

describe('parseWebinarMarkdownToPost', () => {
  test('uses stored hero image when frontmatter image is private S3', () => {
    const heroUrl = 'https://rustfs.devlinesolutions.cloud/dte/bae/blog-images/asset/v1.jpg';
    const post = parseWebinarMarkdownToPost(SAMPLE_MD, {
      title: 'Tax Planning 2026',
      heroImageUrl: heroUrl,
    });

    expect(post.image).toBe(heroUrl);
  });

  test('normalizes Derek to Derek Grills across presenter fields', () => {
    const post = parseWebinarMarkdownToPost(SAMPLE_MD, {
      title: 'Tax Planning 2026',
    });

    expect(post.presenter).toBe('Derek Grills');
    expect(post.speakers[0]?.name).toBe('Derek Grills');
    expect(post.sections.find((s) => s.quote)?.quote?.author).toBe('Derek Grills');
  });

  test('merges FAQs from frontmatter and body sections', () => {
    const post = parseWebinarMarkdownToPost(SAMPLE_MD, {
      title: 'Tax Planning 2026',
    });

    expect(post.faq.length).toBe(2);
    expect(post.faq.some((f) => /recording/i.test(f.question))).toBe(true);
    expect(post.whoShouldAttend.length).toBeGreaterThan(0);
  });
});
