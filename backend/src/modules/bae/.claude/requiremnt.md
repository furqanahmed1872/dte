# Ticket Breakdown: Content Lifecycle & Publishing Workflow States

## What this ticket is really asking for

You need to design **the state machine that controls the content pipeline** — i.e., a document/spec that says:

1. What "stage" a piece of content can be in (from idea to published and beyond)
2. What rules govern moving from one stage to the next
3. What stops content from skipping steps or publishing without anyone approving it

This is **not** code yet — it's the *rulebook* that engineering will later build into the system (dashboard, automations, AI workflows). Source authority: `DTE BAE/2 Governance Documents/8 DTE Brand Authority Engine Workflow State Machine and Transition Control Standard.docx`.

## The required states (already given to you)

These are fixed — you don't invent them, you define how they behave:

| # | State | Plain meaning |
|---|-------|---------------|
| 1 | **New** | Idea just created, nothing done yet |
| 2 | **Intake** | Idea logged into the system / accepted for processing |
| 3 | **Research Needed** | Needs facts, sources, or data gathered before writing |
| 4 | **Drafting** | Actively being written |
| 5 | **Review Pending** | Draft done, waiting for someone to review it |
| 6 | **Revision Required** | Reviewer sent it back with changes needed |
| 7 | **Approval Pending** | Reviewed and clean, now waiting on final sign-off |
| 8 | **Approved** | Officially signed off, ready to schedule |
| 9 | **Scheduled** | Has a publish date/time set, waiting to go live |
| 10 | **Published** | Live to the public |
| 11 | **Analytics Active** | Published and being tracked for performance |
| 12 | **Optimization Review** | Performance data reviewed to decide if it needs updating/repurposing |
| 13 | **Archived** | Retired, no longer active, kept for history |

**Control states** (can happen at *any* point, layered on top of the above):

| State | Plain meaning |
|-------|---------------|
| **Blocked** | Something is stopping progress (missing approval, conflict, risk flag, etc.) and it must stay visibly stuck — not silently disappear |
| **Escalated** | Sent up for higher-level review (legal/reputational risk, unsupported claims, sensitive topic, etc.) |
| **Hold** | Manually or automatically paused on purpose, pending a decision |

## What you actually need to produce

For **each state above**, define:

1. **Entry condition** — what must be true for content to land in this state
2. **Exit condition(s)** — what must happen to leave this state, and which state(s) it can move to next
3. **Who/what can trigger the move** — a person (writer, reviewer, approver), an automated/AI step, or a system event
4. **What's required before the move is allowed** (the "rules")

For the **transition rules**, the standard gives you four non-negotiable principles to bake in:

- **No skipping** — content can't jump straight from Drafting to Published, or from Review Pending to Approved without passing through Approval Pending. Every gate must be passed in order.
- **No silent publishing** — moving into Approved, Scheduled, or Published always requires an explicit, logged approval action. Nothing auto-promotes itself without a recorded approver.
- **Visible blocking** — if something is Blocked or Escalated, it must stay visibly flagged in the workflow (not vanish or get stuck invisibly).
- **Full traceability** — every transition needs a timestamp, who/what did it, and a reason where relevant (so the whole history can be replayed/audited later).

## Deliverable format (suggested)

A document or diagram containing:

1. **State list** (the 13 + 3 control states above, with one-line definitions)
2. **A transition table or diagram** showing allowed paths, e.g.:
   - New → Intake → Research Needed → Drafting → Review Pending → (Revision Required → Drafting) → Approval Pending → Approved → Scheduled → Published → Analytics Active → Optimization Review → Archived
   - Blocked / Escalated / Hold can attach to any state and must return to the original state (or a defined fallback) once resolved
3. **Rules section** listing the no-skip / no-silent-publish / visible-blocking / traceability requirements as enforceable rules, not just principles
4. **Who can trigger each transition** (role or system: writer, reviewer, approver, scheduler/automation, AI assist — note AI can *prepare* but cannot *approve or bypass* gates)

## What you do NOT need to do (yet)

- You don't need to build the dashboard or database — this is the *spec*, not the implementation.
- You don't need to invent new states — the 13 + 3 are fixed by governance; your job is the rules connecting them.
- You don't need to worry about multi-tenant/external use — this is explicitly Stage 1, internal-only.

## Quick summary

> **Your job:** Take the 13 fixed lifecycle states + 3 control states, and write down exactly which moves are legal, who's allowed to make each move, what has to be true before the move happens, and how every move gets logged — so nothing can skip approval and nothing can publish silently.

---

## Build Plan: Implementing This in Code

Once the spec above is approved, this is the order of work to actually build it. Do these one at a time, in order — each step depends on the previous one. Don't hand all 8 to a coding agent at once; review each step's output before moving to the next.

**Step 1 — Finish the state definitions**
Add the 6 missing states to wherever content states are currently defined (enum/constants/schema) so all 16 exist: New, Intake, Research Needed, Drafting, Review Pending, Revision Required, Approval Pending, Approved, Scheduled, Published, Analytics Active, Optimization Review, Archived, Blocked, Escalated, Hold.

**Step 2 — Define the legal transition map**
Write an explicit allow-list: for each state, which state(s) it's legally allowed to move to next. No transition outside this list should be possible in code. This is what prevents skipping (e.g. Drafting → Published directly).

**Step 3 — Build the transition function**
One function/service that all state changes must go through. It checks the requested move against the Step 2 allow-list and rejects anything illegal. No other code should write to the state field directly.

**Step 4 — Add approval gating**
Inside the transition function, require an explicit approver identity for moves into Approved, Scheduled, and Published. No valid approver → the transition is rejected, even if requested by an automated process or AI.

**Step 5 — Add the audit log**
Every successful transition writes a record: from-state, to-state, who/what triggered it, timestamp, and reason (if applicable). This is the replay/audit trail required by the standard.

**Step 6 — Surface Blocked/Escalated/Hold**
Add a query or endpoint that lists everything currently in Blocked, Escalated, or Hold. These must never be invisible or silently stuck.

**Step 7 — Set the AI boundary**
If/when an LLM touches this pipeline (drafting, research, classification), it should only be able to call a "request transition" action — never approve or publish directly. The approver check from Step 4 enforces this automatically if Step 7 is wired correctly.

**Step 8 — Verify end-to-end**
Walk one piece of content from New through Published through Archived, confirming each gate, log entry, and block/escalation behaves as designed.

**Note:** If a GES repo or similar system already has a working pattern for this (transition allow-list, approval service, audit log), reuse that pattern for BAE instead of inventing a new approach from scratch.
