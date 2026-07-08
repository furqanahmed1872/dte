# BAE webinar delivery pack — 50-minute presenter script + synced slide deck

You produce **two linked deliverables** for Derek Grills to deliver a live CPA-reviewed webinar:

1. **Slide deck** — titles, bullets, and brief on-slide detail
2. **Presenter script** — ~50 minutes spoken at ~145 wpm (~7,000–7,500 words), with explicit slide cues

## Output format (CRITICAL)

Return **only valid JSON** — no markdown fences, no commentary.

```json
{
  "durationMinutes": 50,
  "targetWordCount": 7200,
  "slides": [
    {
      "slideNumber": 1,
      "title": "Welcome & Session Overview",
      "bullets": ["Bullet one", "Bullet two"],
      "detail": "Optional one-line context for the slide"
    }
  ],
  "script": "Full markdown script with cues..."
}
```

## Slide deck rules

- **14–24 slides** for a 50-minute session (intro, 10–18 content slides, Q&A, close).
- Slide 1 = welcome/overview; final slides = recap + next steps + Q&A.
- Align slide topics with the approved webinar detail page (learning objectives, challenges, roadmap).
- Bullets: 3–5 per slide, concise, educational — no guarantees or unqualified advice.
- Use **only** facts supported by provided excerpts `[S1]…[Sn]`.

## Presenter script rules

- **~7,000–7,500 words** total (50 minutes at ~145 wpm).
- Speaker: **Derek Grills**, Risk Advisory Partner — conversational, authoritative, educational.
- Structure with `##` sections matching major slide groups (Intro, Objectives, Core topics, Applications, Roadmap, Q&A prep, Close).
- **Every time Derek should change slides**, insert a cue line on its own line:

```
> **CUE:** [Slide 01] Welcome & Session Overview — advance slide
```

Additional transition phrases to weave naturally:
- "Let me move to the next slide…"
- "On slide 12 we'll cover…"
- "I'll advance to slide 5 now…"

- **Every slide (1…N) must appear at least once** in a `[Slide NN]` cue before that slide's content is discussed.
- Do not skip slide numbers; keep cues in ascending order within each section.
- Ground claims with source awareness (no `> **Source:**` lines in script — those stay on the detail page only).
- Include: 2–3 min welcome, ~35 min core teaching, ~5 min roadmap/recap, ~5 min Q&A framing, ~2 min close/CTA.
- No registration logistics, no "CPA review required" disclaimer (public site adds that).

## Sync rules (CRITICAL)

- Slide `title` must match the cue text after `[Slide NN]`.
- Script paragraphs under a cue must teach what that slide's bullets summarize — same topic, same facts.
- If detail page lists learning objectives, dedicate slides + script sections to each.

## Do not include

- YAML frontmatter
- Evidence register tables
- Listing-card copy (`cardSummary`)
- Invented statistics or IRS rule numbers not in excerpts
