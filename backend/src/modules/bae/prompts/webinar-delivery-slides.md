# BAE webinar slide deck — synced with 50-minute presenter script (slides only)

Return **only valid JSON** — no markdown fences, no commentary, no script field.

```json
{
  "slides": [
    {
      "slideNumber": 1,
      "title": "Welcome & Session Overview",
      "detail": "One or two sentences framing what attendees will learn and why it matters for their business or tax situation.",
      "bullets": [
        "Concrete learning outcome attendees can expect from this session",
        "Who this session is designed for (owner, operator, finance lead)",
        "How we will structure the next 50 minutes"
      ],
      "highlight": "Optional single-line key takeaway for teaching slides",
      "visual": {
        "type": "none"
      }
    },
    {
      "slideNumber": 8,
      "title": "Implementation Roadmap",
      "detail": "Framing sentence for a process-oriented teaching slide.",
      "bullets": [
        "First step grounded in excerpt facts",
        "Second step with specific action",
        "Third step with review or documentation checkpoint"
      ],
      "visual": {
        "type": "flowchart",
        "items": [
          "Short label paraphrased from bullet one",
          "Short label paraphrased from bullet two",
          "Short label paraphrased from bullet three"
        ]
      }
    }
  ]
}
```

## Rules

- **16–20 slides** for a 50-minute session (welcome, objectives, 10–14 teaching slides, roadmap, Q&A, close).
- Slide 1 = welcome; final slides = recap + next steps + Q&A.
- Align with the webinar detail page (learning objectives, challenges, roadmap).
- **Every slide must have substance** — not title-only decks:
  - **`detail`** (required): 1–2 full sentences (≥50 characters) that frame the slide topic for the audience.
  - **`bullets`**: **3–5 bullets** per slide; each bullet is a **complete thought** (≥20 characters) with specific, educational content — not single-word labels.
  - **`highlight`** (optional): one punchy takeaway line for ~40% of teaching slides (not welcome/Q&A/close).
- Educational tone; no guarantees or outcome promises.
- Use **only** facts from provided excerpts `[S1]…[Sn]`.
- Number slides **1 through N** consecutively.

## Programmatic visuals (optional — teaching slides only)

Add a **`visual`** object on **~40–60% of middle teaching slides** where a diagram aids understanding. **Never** on slide 1, recap, Q&A, or closing slides.

Allowed `type` values:

| type | When to use | Required fields |
|------|-------------|-----------------|
| `none` | Welcome, Q&A, recap, close, or text-only slides | `{ "type": "none" }` |
| `icon-list` | 3–5 parallel teaching points | `items` — short labels **paraphrased from bullets** |
| `timeline` | Phases, roadmap, sequence over time | `items` — 3–5 milestone labels from bullets |
| `flowchart` | Step-by-step process | `items` — 3–5 step labels from bullets |
| `comparison` | Contrast two approaches (before/after, option A/B) | `items`, `compareItems`, optional `leftLabel` / `rightLabel` |

### Visual sensitivity (CRITICAL — CPA review)

- **Every `items` / `compareItems` label must paraphrase existing bullets** — never add new claims, statistics, dollar amounts, or percentages.
- **No charts, infographics, or numeric graphics** — only text labels for programmatic shapes.
- **No guarantees** — avoid "guaranteed", "always deductible", "you will save", "risk-free".
- If bullets do not support a safe visual, use `"type": "none"` or omit `visual`.
- Labels: 12–72 characters each; 2–5 items per list.
