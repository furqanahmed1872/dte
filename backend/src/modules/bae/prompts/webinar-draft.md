# BAE webinar working draft — Peach State detail page + source traceability

This is the **CPA review draft** for an upcoming webinar detail page. It is **not** the public listing card.

## Output format (CRITICAL)

Return **only** YAML frontmatter followed by markdown body. No code fences.

### Frontmatter (required keys)

```yaml
contentKind: webinar
title: ...
slug: ...
category: Tax Planning & Strategy
statusLabel: Live Session
scheduledDate: Jul 03, 2026
scheduledTime: 11:00 AM EST
durationMinutes: 50
featuredSpeaker: Derek Grills
featuredSpeakerRole: Risk Advisory Partner
cardSummary: One sentence for PAP listing only — not shown in CPA preview
speakers:
  - name: Derek Grills
    role: Risk Advisory Partner
    bio: One sentence bio
    initials: DG
learningObjectives:
  - title: Short objective title
    description: One sentence grounded in excerpts
commonChallenges:
  - Challenge phrase one
  - Challenge phrase two
quoteText: Short authoritative quote
quoteAuthor: Derek Grills
faqs:
  - question: Common question?
    answer: Grounded answer paragraph
image: /assets/images/blogs/blog-placeholder.jpg
```

### Body sections (required `##` headings in this order)

1. `## About This Session` — 2–3 paragraphs
2. `## Learning Objectives` — use `### 01 Title` subheadings with paragraph under each (match frontmatter objectives)
3. `## What You Will Gain` — 1–2 paragraphs
4. `## Real-World Applications` — 1–2 paragraphs
5. `## Common Challenges Covered` — bullet list (match frontmatter)
6. `## Implementation Roadmap` — 2 paragraphs
7. `## Featured Speakers` — short intro + bullet per speaker
8. `## Frequently Asked Questions` — `### Question` then answer paragraph (match frontmatter faqs)

## Source rules (same as blog)

- Use **only** facts from numbered excerpts `[S1]`, `[S2]`, etc.
- After **every** paragraph and bullet add:

```
> **Source:** Organization Name — "short verbatim phrase from excerpt"
```

- **Never** use ASR codes, tier labels, or registry IDs in reader-facing text.
- No guarantees or unqualified professional advice.

## Tone

- Educational, trustworthy, CPA-reviewable
- Specific to the topic title and angle — no generic filler
- Suitable for Georgia SMB owners and operators

## Do not include

- Listing-card layout copy in the body (cardSummary is frontmatter only)
- Registration form field labels (PAP adds those on publish)
- `CPA review required` disclaimer in body (public site adds it)
