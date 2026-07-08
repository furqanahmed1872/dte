/**
 * Explicit allow-list of legal content lifecycle transitions — DTE BAE Workflow State
 * Machine and Transition Control Standard. See docs/content-lifecycle-state-machine.md.
 *
 * This is the single source of truth for "what moves are legal." The transition
 * service (services/content-lifecycle.service.ts) is the only code allowed to read
 * this map and write the `status` field — nothing else may set status directly.
 */
import { ContentLifecycleState, PermissionLevel } from './enums';

/**
 * Entering this state requires an explicit, in-the-moment human approval action
 * (Rule 2 — no silent publishing). AI and system actors are rejected outright.
 */
export const EXPLICIT_APPROVAL_REQUIRED_STATES: ReadonlySet<ContentLifecycleState> = new Set([
  ContentLifecycleState.APPROVED,
]);

/**
 * Entering this state is a mechanical follow-on to an already-recorded approval. A
 * SYSTEM actor (scheduler/publish job) may trigger it, but only if an approver of
 * record exists for the topic (a prior transition into APPROVED with a non-null
 * `triggeredByUserId`). AI actors are still forbidden.
 */
export const APPROVER_OF_RECORD_REQUIRED_STATES: ReadonlySet<ContentLifecycleState> = new Set([
  ContentLifecycleState.SCHEDULED,
  ContentLifecycleState.PUBLISHED,
]);

/**
 * States that, per the roles table (§4 of the spec), no AI actor is ever permitted to
 * trigger directly — only Reviewer/Approver/Scheduler/Content-ops/Admin. This is the
 * concrete enforcement of the "AI boundary" (Rule 6 of the audit standard): AI may
 * prepare/draft/flag, but never self-advance into these states.
 */
export const AI_FORBIDDEN_STATES: ReadonlySet<ContentLifecycleState> = new Set([
  ContentLifecycleState.APPROVAL_PENDING,
  ContentLifecycleState.APPROVED,
  ContentLifecycleState.SCHEDULED,
  ContentLifecycleState.PUBLISHED,
  ContentLifecycleState.ARCHIVED,
]);

/**
 * Minimum permission level required for a USER actor to request a transition into a
 * given state. States not listed have no extra permission requirement beyond being a
 * known actor. Not consulted for SYSTEM actors moving into APPROVER_OF_RECORD_REQUIRED
 * states — those are gated by approver-of-record instead (see above).
 */
export const TRANSITION_PERMISSION_REQUIREMENTS: Partial<
  Record<ContentLifecycleState, PermissionLevel>
> = {
  [ContentLifecycleState.APPROVAL_PENDING]: PermissionLevel.OPERATOR,
  [ContentLifecycleState.APPROVED]: PermissionLevel.APPROVER,
  [ContentLifecycleState.ARCHIVED]: PermissionLevel.OPERATOR,
};

/**
 * Explicit allow-list keyed by current state -> legal next state(s).
 * No skipping (Rule 1): e.g. DRAFTING has no path directly to PUBLISHED, and
 * REVIEW_PENDING has no path directly to APPROVED.
 */
export const LIFECYCLE_TRANSITIONS: Readonly<
  Record<ContentLifecycleState, readonly ContentLifecycleState[]>
> = {
  [ContentLifecycleState.NEW]: [ContentLifecycleState.INTAKE],
  [ContentLifecycleState.INTAKE]: [
    ContentLifecycleState.RESEARCH_NEEDED,
    ContentLifecycleState.DRAFTING,
  ],
  [ContentLifecycleState.RESEARCH_NEEDED]: [ContentLifecycleState.DRAFTING],
  [ContentLifecycleState.DRAFTING]: [ContentLifecycleState.REVIEW_PENDING],
  [ContentLifecycleState.REVIEW_PENDING]: [
    ContentLifecycleState.APPROVAL_PENDING,
    ContentLifecycleState.REVISION_REQUIRED,
  ],
  [ContentLifecycleState.REVISION_REQUIRED]: [ContentLifecycleState.DRAFTING],
  [ContentLifecycleState.APPROVAL_PENDING]: [
    ContentLifecycleState.APPROVED,
    ContentLifecycleState.REVISION_REQUIRED,
  ],
  [ContentLifecycleState.APPROVED]: [ContentLifecycleState.SCHEDULED],
  [ContentLifecycleState.SCHEDULED]: [ContentLifecycleState.PUBLISHED],
  [ContentLifecycleState.PUBLISHED]: [ContentLifecycleState.ANALYTICS_ACTIVE],
  [ContentLifecycleState.ANALYTICS_ACTIVE]: [ContentLifecycleState.OPTIMIZATION_REVIEW],
  [ContentLifecycleState.OPTIMIZATION_REVIEW]: [
    ContentLifecycleState.ARCHIVED,
    ContentLifecycleState.DRAFTING,
  ],
  [ContentLifecycleState.ARCHIVED]: [],
};

/** Lifecycle states for which a `reason` is mandatory on the triggering transition. */
export const REASON_REQUIRED_STATES: ReadonlySet<ContentLifecycleState> = new Set([
  ContentLifecycleState.REVISION_REQUIRED,
]);

export function isLegalLifecycleTransition(
  from: ContentLifecycleState,
  to: ContentLifecycleState,
): boolean {
  return (LIFECYCLE_TRANSITIONS[from] ?? []).includes(to);
}

const PERMISSION_RANK: Record<PermissionLevel, number> = {
  [PermissionLevel.READ_ONLY]: 0,
  [PermissionLevel.OPERATOR]: 1,
  [PermissionLevel.APPROVER]: 2,
  [PermissionLevel.ADMIN]: 3,
};

export function hasMinimumPermission(
  actual: PermissionLevel,
  required: PermissionLevel,
): boolean {
  return PERMISSION_RANK[actual] >= PERMISSION_RANK[required];
}
