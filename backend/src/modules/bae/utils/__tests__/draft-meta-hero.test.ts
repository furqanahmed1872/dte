import { describe, expect, test } from 'bun:test';

import { patchContentBodyImage } from '../draft-meta';

describe('patchContentBodyImage', () => {
  test('updates image frontmatter while preserving body', () => {
    const body = `---
title: Debit Report
image: /assets/images/blogs/blog-placeholder.jpg
excerpt: Summary line
---

# Debit Report

Body paragraph.
`;

    const updated = patchContentBodyImage(body, 'https://cdn.example.com/bae/blog-images/asset/v1.jpg');

    expect(updated).toContain('image: https://cdn.example.com/bae/blog-images/asset/v1.jpg');
    expect(updated).toContain('# Debit Report');
    expect(updated).not.toContain('blog-placeholder.jpg');
  });
});
