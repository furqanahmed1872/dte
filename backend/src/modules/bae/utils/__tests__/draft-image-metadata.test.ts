import { describe, expect, test } from 'bun:test';
import {
  extractDraftImageMetadata,
  isolateImageMetadataBlock,
  stripDraftImageMetadataBlock,
} from '../draft-image-metadata';

const SAMPLE = `# Title

Intro paragraph.

<!-- BAE_IMAGE_METADATA_START -->
\`\`\`json
{
  "hero": {
    "url": "https://cdn.example.com/hero.jpg",
    "alt": "Hero alt",
    "description": "Hero description",
    "tags": ["hero"],
    "placement": "hero"
  },
  "body": [
    {
      "url": "https://cdn.example.com/img-1.jpg",
      "alt": "Image one",
      "description": "Image one description",
      "tags": ["section-1"],
      "placement": "After section: Planning",
      "sectionHeading": "Planning"
    }
  ]
}
\`\`\`
<!-- BAE_IMAGE_METADATA_END -->
`;

const CORRUPTED = `<!-- BAE_IMAGE_METADATA_START -->
\`\`\`json
{
  "hero": {
    "url": "https://cdn.example.com/hero.jpg",
> **Source:** IRS — "fragment" <!--bae:S1-->
    "alt": "Hero alt",
    "tags": ["hero"],
    "placement": "hero"
  },
  "body": [
    {
      "url": "https://cdn.example.com/img-1.jpg",
> **Source:** Tax Court — "fragment" <!--bae:S2-->
      "alt": "Image one",
      "sectionHeading": "Planning"
    }
  ]
}
<!-- BAE_IMAGE_METADATA_END -->`;

describe('draft-image-metadata', () => {
  test('extracts hero and body image metadata', () => {
    const images = extractDraftImageMetadata(SAMPLE);
    expect(images.length).toBe(2);
    expect(images[0]?.placementKey).toBe('hero');
    expect(images[1]?.sectionHeading).toBe('Planning');
  });

  test('strips metadata block from markdown', () => {
    const cleaned = stripDraftImageMetadataBlock(SAMPLE);
    expect(cleaned).toContain('# Title');
    expect(cleaned).not.toContain('BAE_IMAGE_METADATA_START');
  });

  test('salvages metadata when source lines were injected into JSON', () => {
    const images = extractDraftImageMetadata(CORRUPTED);
    expect(images.length).toBe(2);
    expect(images[0]?.imageUrl).toContain('hero.jpg');
    expect(images[1]?.sectionHeading).toBe('Planning');
  });

  test('isolates metadata block before draft normalization', () => {
    const isolated = isolateImageMetadataBlock(`${SAMPLE}\n\n## Section`);
    expect(isolated.metadataBlock).toContain('BAE_IMAGE_METADATA_START');
    expect(isolated.body).not.toContain('BAE_IMAGE_METADATA_START');
    expect(isolated.body).toContain('## Section');
  });

  test('sanitizes injected source lines inside isolated metadata block', () => {
    const isolated = isolateImageMetadataBlock(CORRUPTED);
    expect(isolated.metadataBlock).not.toMatch(/^>\s*\*\*Source:\*\*/m);
    const images = extractDraftImageMetadata(isolated.metadataBlock ?? '');
    expect(images.length).toBeGreaterThanOrEqual(2);
  });

  test('strips metadata block without closing code fence', () => {
    const withoutFence = CORRUPTED;
    const cleaned = stripDraftImageMetadataBlock(withoutFence);
    expect(cleaned).not.toContain('BAE_IMAGE_METADATA_START');
  });
});
