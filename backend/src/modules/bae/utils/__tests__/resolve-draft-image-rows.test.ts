import { describe, expect, test } from 'bun:test';
import { resolveDraftImageRowsForPersist } from '../resolve-draft-image-rows';

const DRAFT_BODY = `---
title: Tax education report 2025
---

# Tax education report 2025

## Important Deadlines

Body text.

<!-- BAE_IMAGE_METADATA_START -->
\`\`\`json
{
  "hero": {
    "url": "https://cdn.example.com/blog/hero.jpg",
    "alt": "Hero alt",
    "placement": "hero"
  },
  "body": [
    {
      "url": "https://cdn.example.com/blog/body.jpg",
      "alt": "Body alt",
      "sectionHeading": "Important Deadlines",
      "tags": ["deadlines"]
    }
  ]
}
\`\`\`
<!-- BAE_IMAGE_METADATA_END -->
`;

describe('resolveDraftImageRowsForPersist', () => {
  test('extracts image rows from markdown when draftImages is empty', () => {
    const result = resolveDraftImageRowsForPersist({
      draftImages: [],
      draftBody: DRAFT_BODY,
    });

    expect(result.images.length).toBe(2);
    expect(result.bodyWithoutMetadataBlock).not.toContain('BAE_IMAGE_METADATA_START');
  });

  test('preserves previous S3 urls on regenerate', () => {
    const result = resolveDraftImageRowsForPersist({
      draftImages: [],
      draftBody: DRAFT_BODY,
      preserveImageUrlsOnRegenerate: true,
      previousImages: [
        {
          imageUrl: 'https://rustfs.example.com/bae/blog-images/asset/v1/body-1.jpg',
          altText: 'Old alt',
          description: null,
          tags: [],
          placementKey: 'After section: Important Deadlines',
          sectionHeading: 'Important Deadlines',
          sortOrder: 1,
        },
      ],
    });

    const body = result.images.find((img) => img.sectionHeading === 'Important Deadlines');
    expect(body?.imageUrl).toBe('https://rustfs.example.com/bae/blog-images/asset/v1/body-1.jpg');
  });
});
