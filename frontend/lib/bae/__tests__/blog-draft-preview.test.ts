import { describe, expect, test } from "bun:test";
import { parseBlogDraftForReviewPreview } from "../blog-draft-preview";

const DRAFT_WITH_IMAGES = `---
title: Sales Tax Timeline
excerpt: Monthly filing timeline for local businesses.
category: Tax Planning & Strategy
image: /assets/images/blogs/blog-placeholder.jpg
---

# Sales Tax Timeline

> **INTRO** — Keep due dates visible.

## Filing Dates

Monthly due dates vary by state cadence.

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
      "url": "https://cdn.example.com/calendar.jpg",
      "alt": "Calendar image",
      "description": "Deadline calendar",
      "tags": ["dates"],
      "placement": "After section: Filing Dates",
      "sectionHeading": "Filing Dates"
    }
  ]
}
\`\`\`
<!-- BAE_IMAGE_METADATA_END -->
`;

const CORRUPTED_DRAFT = `---
title: Sales Tax
excerpt: Sales tax overview.
category: Tax Planning & Strategy
---

# Sales Tax

## Important Filing Deadlines

Deadline paragraph.

<!-- BAE_IMAGE_METADATA_START -->
\`\`\`json
{
  "hero": {
    "url": "https://cdn.example.com/hero-sales-tax.jpg",
> **Source:** IRS — "filing guidance" <!--bae:S1-->
    "alt": "Sales tax regulations overview",
    "tags": ["sales-tax"],
    "placement": "hero"
  },
  "body": [
    {
      "url": "https://cdn.example.com/chart.jpg",
> **Source:** Tax Court — "welcome" <!--bae:S2-->
      "alt": "Chart showing deadlines",
      "sectionHeading": "Important Filing Deadlines"
    }
  ]
}
<!-- BAE_IMAGE_METADATA_END -->
`;

describe("parseBlogDraftForReviewPreview images", () => {
  test("parses image metadata from markdown block", () => {
    const parsed = parseBlogDraftForReviewPreview(DRAFT_WITH_IMAGES);
    expect(parsed.images.length).toBe(2);
    expect(parsed.images[0]?.placementKey).toBe("hero");
    expect(parsed.images[1]?.sectionHeading).toBe("Filing Dates");
    expect(parsed.meta.heroImage).toContain("hero.jpg");
  });

  test("salvages corrupted metadata block with injected source lines", () => {
    const parsed = parseBlogDraftForReviewPreview(CORRUPTED_DRAFT);
    expect(parsed.images.length).toBe(2);
    expect(parsed.images[1]?.sectionHeading).toBe("Important Filing Deadlines");
  });

  test("strips governance Sources footer from website preview", () => {
    const draft = `---
title: Credit Report
category: Tax
---

# Credit Report

## Conclusion

Final thoughts for readers.

## Sources

*CPA review required before publication. Remove all \`> **Source:**\` lines and the Evidence Register before publishing to the live site.*`;

    const parsed = parseBlogDraftForReviewPreview(draft);
    const headings = parsed.blocks.filter((b) => b.kind === "heading").map((b) => b.text);
    const paragraphs = parsed.blocks.filter((b) => b.kind === "paragraph").map((b) => b.text);

    expect(headings).not.toContain("Sources");
    expect(paragraphs.join(" ")).not.toMatch(/CPA review required/i);
    expect(paragraphs.some((p) => /Final thoughts/i.test(p))).toBe(true);
  });
});
