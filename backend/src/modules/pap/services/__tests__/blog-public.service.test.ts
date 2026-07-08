import { describe, expect, test } from 'bun:test';
import { parseBlogMarkdownToPost } from '../blog-post.parser';

const SAMPLE_MD = `---
slug: example-post
title: Example Post
excerpt: Short excerpt.
category: Tax Planning & Strategy
date: June 24, 2026
author: Derek Grills, PhD, CPA, CGFM
authorThumb: /speakers/podcast-1.jpg
authorImage: /speakers/podcast-1.jpg
authorBio: Bio here.
image: /assets/images/blogs/blog-placeholder.jpg
readTime: 5 min read
tags:
  - Tax
---

# Example Post

> **INTRO** — Lead sentence.

Body paragraph.
`;

describe('public blog JSON shape', () => {
  test('parser output matches Website BlogPost fields', () => {
    const post = parseBlogMarkdownToPost(SAMPLE_MD, {
      title: 'Example Post',
      publishedAt: new Date('2026-06-24'),
    });

    expect(post.slug).toBe('example-post');
    expect(post.title).toBe('Example Post');
    expect(post.excerpt).toBeTruthy();
    expect(post.category).toBeTruthy();
    expect(post.author).toBeTruthy();
    expect(Array.isArray(post.tags)).toBe(true);
    expect(Array.isArray(post.paragraphs)).toBe(true);
    expect(Array.isArray(post.sections)).toBe(true);
    expect(typeof post.intro).toBe('string');
  });
});
