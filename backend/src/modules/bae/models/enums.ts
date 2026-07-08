/** Application-level enums — stored as TEXT in PostgreSQL, validated in code. */

export const AuthorityLevel = {
  LEVEL_1_PRIMARY: 'LEVEL_1_PRIMARY',
  LEVEL_2_SECONDARY: 'LEVEL_2_SECONDARY',
  LEVEL_3_INTERNAL: 'LEVEL_3_INTERNAL',
  NOT_USABLE: 'NOT_USABLE',
} as const;

export type AuthorityLevel = (typeof AuthorityLevel)[keyof typeof AuthorityLevel];

export const SourceReliabilityLevel = {
  PRIMARY: 'PRIMARY',
  HIGH: 'HIGH',
  MODERATE: 'MODERATE',
  LOW: 'LOW',
  NOT_USABLE: 'NOT_USABLE',
} as const;

export type SourceReliabilityLevel =
  (typeof SourceReliabilityLevel)[keyof typeof SourceReliabilityLevel];

export const JurisdictionScope = {
  FEDERAL: 'FEDERAL',
  GEORGIA: 'GEORGIA',
  STATE_SPECIFIC: 'STATE_SPECIFIC',
  LOCAL: 'LOCAL',
  MULTI_STATE: 'MULTI_STATE',
  INTERNATIONAL: 'INTERNATIONAL',
  INTERNAL_ONLY: 'INTERNAL_ONLY',
  NOT_APPLICABLE: 'NOT_APPLICABLE',
} as const;

export type JurisdictionScope = (typeof JurisdictionScope)[keyof typeof JurisdictionScope];

export const ContradictionStatus = {
  NONE_FOUND: 'NONE_FOUND',
  POSSIBLE_CONFLICT: 'POSSIBLE_CONFLICT',
  CONFLICT_FOUND: 'CONFLICT_FOUND',
  NOT_REVIEWED: 'NOT_REVIEWED',
} as const;

export type ContradictionStatus = (typeof ContradictionStatus)[keyof typeof ContradictionStatus];

export const AkrWorkflowState = {
  INITIATED: 'INITIATED',
  PROCESSING: 'PROCESSING',
  REVIEW_REQUIRED: 'REVIEW_REQUIRED',
  APPROVED: 'APPROVED',
  BLOCKED: 'BLOCKED',
  ESCALATED: 'ESCALATED',
  ARCHIVED: 'ARCHIVED',
} as const;

export type AkrWorkflowState = (typeof AkrWorkflowState)[keyof typeof AkrWorkflowState];

export const ApprovalState = {
  NOT_REQUIRED: 'NOT_REQUIRED',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  UNDER_REVIEW: 'UNDER_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  ESCALATED: 'ESCALATED',
} as const;

export type ApprovalState = (typeof ApprovalState)[keyof typeof ApprovalState];

export const SynchronizationState = {
  SYNCHRONIZED: 'SYNCHRONIZED',
  PENDING_SYNC: 'PENDING_SYNC',
  SYNC_FAILED: 'SYNC_FAILED',
  SYNC_BLOCKED: 'SYNC_BLOCKED',
  SYNC_RECOVERING: 'SYNC_RECOVERING',
} as const;

export type SynchronizationState = (typeof SynchronizationState)[keyof typeof SynchronizationState];

export const FreshnessStatus = {
  CURRENT: 'CURRENT',
  AGING: 'AGING',
  STALE: 'STALE',
  REVIEW_REQUIRED: 'REVIEW_REQUIRED',
  NOT_APPLICABLE: 'NOT_APPLICABLE',
} as const;

export type FreshnessStatus = (typeof FreshnessStatus)[keyof typeof FreshnessStatus];

export const ConfidenceLevel = {
  HIGH: 'HIGH',
  MODERATE: 'MODERATE',
  LOW: 'LOW',
  BLOCKED: 'BLOCKED',
} as const;

export type ConfidenceLevel = (typeof ConfidenceLevel)[keyof typeof ConfidenceLevel];

export const EvidencePacketType = {
  TOPIC: 'TOPIC',
  ARTICLE: 'ARTICLE',
  ALERT: 'ALERT',
  LANDING_PAGE: 'LANDING_PAGE',
  SOCIAL: 'SOCIAL',
  GOOGLE_PROFILE: 'GOOGLE_PROFILE',
  EMAIL: 'EMAIL',
  WEBINAR: 'WEBINAR',
  CAMPAIGN: 'CAMPAIGN',
  INTERNAL_ONLY: 'INTERNAL_ONLY',
} as const;

export type EvidencePacketType = (typeof EvidencePacketType)[keyof typeof EvidencePacketType];

export const CitationType = {
  DIRECT_SUPPORT: 'DIRECT_SUPPORT',
  CONTEXT_SUPPORT: 'CONTEXT_SUPPORT',
  LIMITATION: 'LIMITATION',
  CONTRADICTION: 'CONTRADICTION',
  BACKGROUND: 'BACKGROUND',
  NOT_USABLE: 'NOT_USABLE',
} as const;

export type CitationType = (typeof CitationType)[keyof typeof CitationType];

export const SupportSufficiency = {
  SUPPORTED: 'SUPPORTED',
  PARTIALLY_SUPPORTED: 'PARTIALLY_SUPPORTED',
  UNSUPPORTED: 'UNSUPPORTED',
  REQUIRES_REWRITE: 'REQUIRES_REWRITE',
  NOT_A_CLAIM: 'NOT_A_CLAIM',
} as const;

export type SupportSufficiency = (typeof SupportSufficiency)[keyof typeof SupportSufficiency];

export const ClaimUseEffect = {
  ALLOW: 'ALLOW',
  ALLOW_WITH_LIMITS: 'ALLOW_WITH_LIMITS',
  REVIEW_REQUIRED: 'REVIEW_REQUIRED',
  BLOCK: 'BLOCK',
} as const;

export type ClaimUseEffect = (typeof ClaimUseEffect)[keyof typeof ClaimUseEffect];

export const JurisdictionClaimAllowed = {
  TRUE: 'TRUE',
  FALSE: 'FALSE',
  REVIEW_REQUIRED: 'REVIEW_REQUIRED',
} as const;

export type JurisdictionClaimAllowed =
  (typeof JurisdictionClaimAllowed)[keyof typeof JurisdictionClaimAllowed];

export const ReviewScope = {
  SOURCE: 'SOURCE',
  EVIDENCE_PACKET: 'EVIDENCE_PACKET',
  CLAIM_USE_BOUNDARY: 'CLAIM_USE_BOUNDARY',
  JURISDICTION: 'JURISDICTION',
  CONFIDENCE: 'CONFIDENCE',
  CONTRADICTION: 'CONTRADICTION',
  RELEASE_SUPPORT: 'RELEASE_SUPPORT',
} as const;

export type ReviewScope = (typeof ReviewScope)[keyof typeof ReviewScope];

export const ReviewDecision = {
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  HOLD: 'HOLD',
  REVISION_REQUIRED: 'REVISION_REQUIRED',
  ESCALATED: 'ESCALATED',
} as const;

export type ReviewDecision = (typeof ReviewDecision)[keyof typeof ReviewDecision];

export const ReleaseSupportStatus = {
  SUPPORTED: 'SUPPORTED',
  PARTIALLY_SUPPORTED: 'PARTIALLY_SUPPORTED',
  UNSUPPORTED: 'UNSUPPORTED',
  BLOCKED: 'BLOCKED',
  NOT_REQUIRED: 'NOT_REQUIRED',
} as const;

export type ReleaseSupportStatus = (typeof ReleaseSupportStatus)[keyof typeof ReleaseSupportStatus];

export const AkrFailureClassification = {
  EVIDENCE_MISSING: 'EVIDENCE_MISSING',
  SOURCE_INACCESSIBLE: 'SOURCE_INACCESSIBLE',
  SOURCE_STALE: 'SOURCE_STALE',
  SOURCE_CONTRADICTION: 'SOURCE_CONTRADICTION',
  AUTHORITY_LEVEL_UNDEFINED: 'AUTHORITY_LEVEL_UNDEFINED',
  CLAIM_UNSUPPORTED: 'CLAIM_UNSUPPORTED',
  CLAIM_OVERSTATED: 'CLAIM_OVERSTATED',
  JURISDICTION_UNCLEAR: 'JURISDICTION_UNCLEAR',
  AKR_SYNC_FAILURE: 'AKR_SYNC_FAILURE',
  APPROVAL_BYPASS: 'APPROVAL_BYPASS',
} as const;

export type AkrFailureClassification =
  (typeof AkrFailureClassification)[keyof typeof AkrFailureClassification];

export const EscalationSeverity = {
  LOW: 'LOW',
  MODERATE: 'MODERATE',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
  SYSTEM_CRITICAL: 'SYSTEM_CRITICAL',
} as const;

export type EscalationSeverity = (typeof EscalationSeverity)[keyof typeof EscalationSeverity];

/**
 * Content lifecycle states — DTE BAE Workflow State Machine and Transition Control
 * Standard. 13 lifecycle states + 3 control states (Blocked/Escalated/Hold) = 16 total.
 * See: src/modules/bae/docs/content-lifecycle-state-machine.md
 */
export const TopicStatus = {
  // Lifecycle states (backbone order)
  NEW: 'NEW',
  INTAKE: 'INTAKE',
  RESEARCH_NEEDED: 'RESEARCH_NEEDED',
  DRAFTING: 'DRAFTING',
  REVIEW_PENDING: 'REVIEW_PENDING',
  REVISION_REQUIRED: 'REVISION_REQUIRED',
  APPROVAL_PENDING: 'APPROVAL_PENDING',
  APPROVED: 'APPROVED',
  SCHEDULED: 'SCHEDULED',
  PUBLISHED: 'PUBLISHED',
  ANALYTICS_ACTIVE: 'ANALYTICS_ACTIVE',
  OPTIMIZATION_REVIEW: 'OPTIMIZATION_REVIEW',
  ARCHIVED: 'ARCHIVED',
  // Control states — overlay on top of the lifecycle state, see ContentLifecycleControlState
  BLOCKED: 'BLOCKED',
  ESCALATED: 'ESCALATED',
  HOLD: 'HOLD',
  // Non-spec operational state, kept for existing failure handling
  ERROR: 'ERROR',
} as const;

export type TopicStatus = (typeof TopicStatus)[keyof typeof TopicStatus];

/** The 13 ordered lifecycle states (excludes control states and ERROR). */
export const ContentLifecycleState = {
  NEW: 'NEW',
  INTAKE: 'INTAKE',
  RESEARCH_NEEDED: 'RESEARCH_NEEDED',
  DRAFTING: 'DRAFTING',
  REVIEW_PENDING: 'REVIEW_PENDING',
  REVISION_REQUIRED: 'REVISION_REQUIRED',
  APPROVAL_PENDING: 'APPROVAL_PENDING',
  APPROVED: 'APPROVED',
  SCHEDULED: 'SCHEDULED',
  PUBLISHED: 'PUBLISHED',
  ANALYTICS_ACTIVE: 'ANALYTICS_ACTIVE',
  OPTIMIZATION_REVIEW: 'OPTIMIZATION_REVIEW',
  ARCHIVED: 'ARCHIVED',
} as const;

export type ContentLifecycleState =
  (typeof ContentLifecycleState)[keyof typeof ContentLifecycleState];

/** The 3 control states that can attach to any lifecycle state. */
export const ContentLifecycleControlState = {
  BLOCKED: 'BLOCKED',
  ESCALATED: 'ESCALATED',
  HOLD: 'HOLD',
} as const;

export type ContentLifecycleControlState =
  (typeof ContentLifecycleControlState)[keyof typeof ContentLifecycleControlState];

/** Who/what triggered a transition — required for every audit record (Rule 4). */
export const TransitionActorType = {
  USER: 'USER',
  AI: 'AI',
  SYSTEM: 'SYSTEM',
} as const;

export type TransitionActorType = (typeof TransitionActorType)[keyof typeof TransitionActorType];

export const SourceType = {
  IRS: 'IRS',
  FINANCIAL_NEWS: 'FINANCIAL_NEWS',
  SPORTS_PUBLIC_EVENT: 'SPORTS_PUBLIC_EVENT',
  ECONOMIC_REPORT: 'ECONOMIC_REPORT',
  SOCIAL_TREND: 'SOCIAL_TREND',
  INTERNAL_MANUAL_TOPIC: 'INTERNAL_MANUAL_TOPIC',
  BOOK_CONTENT: 'BOOK_CONTENT',
  BUSINESS_ARTICLE: 'BUSINESS_ARTICLE',
  GOVERNMENT_ANNOUNCEMENT: 'GOVERNMENT_ANNOUNCEMENT',
  OTHER: 'OTHER',
} as const;

export type SourceType = (typeof SourceType)[keyof typeof SourceType];

export const ContentType = {
  BLOG: 'BLOG',
  WEBINAR: 'WEBINAR',
  SOCIAL: 'SOCIAL',
  LANDING_PAGE: 'LANDING_PAGE',
  EMAIL: 'EMAIL',
  ALERT: 'ALERT',
  GOOGLE_PROFILE: 'GOOGLE_PROFILE',
  VIDEO: 'VIDEO',
  OTHER: 'OTHER',
} as const;

export type ContentType = (typeof ContentType)[keyof typeof ContentType];

export const RiskLevel = {
  LOW: 'LOW',
  MODERATE: 'MODERATE',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
} as const;

export type RiskLevel = (typeof RiskLevel)[keyof typeof RiskLevel];

export const PlatformName = {
  LINKEDIN: 'LINKEDIN',
  FACEBOOK: 'FACEBOOK',
  INSTAGRAM: 'INSTAGRAM',
  TIKTOK: 'TIKTOK',
  YOUTUBE: 'YOUTUBE',
  X: 'X',
  GOOGLE_BUSINESS_PROFILE: 'GOOGLE_BUSINESS_PROFILE',
  BLOG: 'BLOG',
  WEBINAR: 'WEBINAR',
  LANDING_PAGE: 'LANDING_PAGE',
  CRM_EMAIL: 'CRM_EMAIL',
} as const;

export type PlatformName = (typeof PlatformName)[keyof typeof PlatformName];

export const ScheduleStatus = {
  UNSCHEDULED: 'UNSCHEDULED',
  SCHEDULED: 'SCHEDULED',
  RESCHEDULED: 'RESCHEDULED',
  CANCELLED: 'CANCELLED',
} as const;

export type ScheduleStatus = (typeof ScheduleStatus)[keyof typeof ScheduleStatus];

export const PublishStatus = {
  DRAFT: 'DRAFT',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  APPROVED: 'APPROVED',
  SCHEDULED: 'SCHEDULED',
  SENT_TO_PAP: 'SENT_TO_PAP',
  PUBLISHED: 'PUBLISHED',
  FAILED: 'FAILED',
  ARCHIVED: 'ARCHIVED',
} as const;

export type PublishStatus = (typeof PublishStatus)[keyof typeof PublishStatus];

export const AnalyticsStatus = {
  NOT_TRACKED: 'NOT_TRACKED',
  ACTIVE: 'ACTIVE',
  PAUSED: 'PAUSED',
  ERROR: 'ERROR',
} as const;

export type AnalyticsStatus = (typeof AnalyticsStatus)[keyof typeof AnalyticsStatus];

export const ApprovalStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  HOLD: 'HOLD',
  REVISION_REQUIRED: 'REVISION_REQUIRED',
  ESCALATED: 'ESCALATED',
} as const;

export type ApprovalStatus = (typeof ApprovalStatus)[keyof typeof ApprovalStatus];

export const CtaType = {
  BOOK_CONSULTATION: 'BOOK_CONSULTATION',
  DOWNLOAD_LEAD_MAGNET: 'DOWNLOAD_LEAD_MAGNET',
  VISIT_BLOG: 'VISIT_BLOG',
  SCHEDULE_CALL: 'SCHEDULE_CALL',
  LEARN_MORE: 'LEARN_MORE',
  WATCH_VIDEO: 'WATCH_VIDEO',
  DOWNLOAD_GUIDE: 'DOWNLOAD_GUIDE',
  CONTACT_PEACH_STATE_CPA: 'CONTACT_PEACH_STATE_CPA',
} as const;

export type CtaType = (typeof CtaType)[keyof typeof CtaType];

export const DestinationType = {
  BLOG_ARTICLE: 'BLOG_ARTICLE',
  LANDING_PAGE: 'LANDING_PAGE',
  BOOKING_PAGE: 'BOOKING_PAGE',
  CONTACT_FORM: 'CONTACT_FORM',
  LEAD_MAGNET: 'LEAD_MAGNET',
  WEBINAR: 'WEBINAR',
  SERVICE_PAGE: 'SERVICE_PAGE',
  PROOF_BEFORE_AUTOMATION_PAGE: 'PROOF_BEFORE_AUTOMATION_PAGE',
} as const;

export type DestinationType = (typeof DestinationType)[keyof typeof DestinationType];

export const DestinationStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  ARCHIVED: 'ARCHIVED',
} as const;

export type DestinationStatus = (typeof DestinationStatus)[keyof typeof DestinationStatus];

export const CampaignType = {
  TAX_SEASON: 'TAX_SEASON',
  BOOK_LAUNCH: 'BOOK_LAUNCH',
  CURRENT_EVENT: 'CURRENT_EVENT',
  SERVICE_LINE: 'SERVICE_LINE',
  SEO_CLUSTER: 'SEO_CLUSTER',
  GOOGLE_PROFILE: 'GOOGLE_PROFILE',
  OTHER: 'OTHER',
} as const;

export type CampaignType = (typeof CampaignType)[keyof typeof CampaignType];

export const CampaignStatus = {
  PLANNED: 'PLANNED',
  ACTIVE: 'ACTIVE',
  PAUSED: 'PAUSED',
  COMPLETED: 'COMPLETED',
  ARCHIVED: 'ARCHIVED',
} as const;

export type CampaignStatus = (typeof CampaignStatus)[keyof typeof CampaignStatus];

export const AnalyticsEventType = {
  IMPRESSION: 'IMPRESSION',
  CLICK: 'CLICK',
  SHARE: 'SHARE',
  SAVE: 'SAVE',
  COMMENT: 'COMMENT',
  BOOKING: 'BOOKING',
  FORM_SUBMISSION: 'FORM_SUBMISSION',
  LEAD_CREATION: 'LEAD_CREATION',
  PROFILE_VISIT: 'PROFILE_VISIT',
  GOOGLE_INTERACTION: 'GOOGLE_INTERACTION',
} as const;

export type AnalyticsEventType = (typeof AnalyticsEventType)[keyof typeof AnalyticsEventType];

export const LeadStatus = {
  NEW: 'NEW',
  CONTACTED: 'CONTACTED',
  QUALIFIED: 'QUALIFIED',
  CONSULTATION_SCHEDULED: 'CONSULTATION_SCHEDULED',
  CLIENT_CONVERTED: 'CLIENT_CONVERTED',
  CLOSED_LOST: 'CLOSED_LOST',
} as const;

export type LeadStatus = (typeof LeadStatus)[keyof typeof LeadStatus];

export const ConsultationType = {
  INITIAL: 'INITIAL',
  FOLLOW_UP: 'FOLLOW_UP',
  TAX_PLANNING: 'TAX_PLANNING',
  ADVISORY: 'ADVISORY',
  OTHER: 'OTHER',
} as const;

export type ConsultationType = (typeof ConsultationType)[keyof typeof ConsultationType];

export const ConsultationStatus = {
  SCHEDULED: 'SCHEDULED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  NO_SHOW: 'NO_SHOW',
  RESCHEDULED: 'RESCHEDULED',
} as const;

export type ConsultationStatus = (typeof ConsultationStatus)[keyof typeof ConsultationStatus];

export const OutcomeStatus = {
  OPEN: 'OPEN',
  WON: 'WON',
  LOST: 'LOST',
  NURTURE: 'NURTURE',
  NOT_APPLICABLE: 'NOT_APPLICABLE',
} as const;

export type OutcomeStatus = (typeof OutcomeStatus)[keyof typeof OutcomeStatus];

export const RoleType = {
  OWNER_CPA: 'OWNER_CPA',
  TECHNICAL_BUILDER: 'TECHNICAL_BUILDER',
  ADMIN: 'ADMIN',
  SUPPORT_USER: 'SUPPORT_USER',
} as const;

export type RoleType = (typeof RoleType)[keyof typeof RoleType];

export const PermissionLevel = {
  READ_ONLY: 'READ_ONLY',
  OPERATOR: 'OPERATOR',
  APPROVER: 'APPROVER',
  ADMIN: 'ADMIN',
} as const;

export type PermissionLevel = (typeof PermissionLevel)[keyof typeof PermissionLevel];

export const ContentVersionChangeType = {
  INITIAL: 'INITIAL',
  FULL_REGENERATE: 'FULL_REGENERATE',
  SECTION_REGENERATE: 'SECTION_REGENERATE',
  ROLLBACK: 'ROLLBACK',
} as const;

export type ContentVersionChangeType =
  (typeof ContentVersionChangeType)[keyof typeof ContentVersionChangeType];

export const AssetType = {
  IMAGE: 'IMAGE',
  LOGO: 'LOGO',
  VIDEO_CLIP: 'VIDEO_CLIP',
  VOICE_SAMPLE: 'VOICE_SAMPLE',
  THUMBNAIL: 'THUMBNAIL',
  PRESENTATION_ASSET: 'PRESENTATION_ASSET',
} as const;

export type AssetType = (typeof AssetType)[keyof typeof AssetType];

export const AssetApprovalStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  RESTRICTED: 'RESTRICTED',
} as const;

export type AssetApprovalStatus = (typeof AssetApprovalStatus)[keyof typeof AssetApprovalStatus];

export const RecoveryStatus = {
  OPEN: 'OPEN',
  IN_PROGRESS: 'IN_PROGRESS',
  RESOLVED: 'RESOLVED',
  ESCALATED: 'ESCALATED',
  CLOSED: 'CLOSED',
} as const;

export type RecoveryStatus = (typeof RecoveryStatus)[keyof typeof RecoveryStatus];

/** DTE Approved Source Registry — Tier 0–7 */
export const SourceTier = {
  T0: 'T0',
  T1: 'T1',
  T2: 'T2',
  T3: 'T3',
  T4: 'T4',
  T5: 'T5',
  T6: 'T6',
  T7: 'T7',
} as const;

export type SourceTier = (typeof SourceTier)[keyof typeof SourceTier];

/** Registry approval states — Sheet 14 */
export const RegistryApprovalState = {
  PROPOSED: 'PROPOSED',
  DRAFT: 'DRAFT',
  APPROVED: 'APPROVED',
  RESTRICTED: 'RESTRICTED',
  REJECTED: 'REJECTED',
  RETIRED: 'RETIRED',
} as const;

export type RegistryApprovalState =
  (typeof RegistryApprovalState)[keyof typeof RegistryApprovalState];

/** Source fetch log content types */
export const FetchContentType = {
  HTML: 'HTML',
  PDF: 'PDF',
  JSON: 'JSON',
  RSS: 'RSS',
  TEXT: 'TEXT',
  UNAVAILABLE: 'UNAVAILABLE',
} as const;

export type FetchContentType = (typeof FetchContentType)[keyof typeof FetchContentType];

/** Source fetch status */
export const FetchStatus = {
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
  BLOCKED: 'BLOCKED',
  PARTIAL: 'PARTIAL',
} as const;

export type FetchStatus = (typeof FetchStatus)[keyof typeof FetchStatus];

/** RabbitMQ content generation job types */
export const ContentGenerationJobType = {
  BLOG_GENERATE: 'bae.blog.generate',
  WEBINAR_GENERATE: 'bae.webinar.generate',
  WEBINAR_SCRIPT_GENERATE: 'bae.webinar.script.generate',
  SOCIAL_POST_GENERATE: 'bae.social.post.generate',
  TOPIC_DISCOVER: 'bae.topic.discover',
} as const;

export type ContentGenerationJobType =
  (typeof ContentGenerationJobType)[keyof typeof ContentGenerationJobType];

export const ContentGenerationJobStatus = {
  QUEUED: 'QUEUED',
  RUNNING: 'RUNNING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  BLOCKED: 'BLOCKED',
  CANCELLED: 'CANCELLED',
} as const;

export type ContentGenerationJobStatus =
  (typeof ContentGenerationJobStatus)[keyof typeof ContentGenerationJobStatus];

export const ContentGenerationJobStep = {
  QUEUED: 'QUEUED',
  SOURCES_SELECTING: 'SOURCES_SELECTING',
  SOURCES_SELECTED: 'SOURCES_SELECTED',
  EXTRACTING: 'EXTRACTING',
  EVIDENCE_READY: 'EVIDENCE_READY',
  DRAFTING: 'DRAFTING',
  DRAFT_SAVED: 'DRAFT_SAVED',
  GENERATING_IMAGE: 'GENERATING_IMAGE',
  ASSEMBLING: 'ASSEMBLING',
  COMPLETED: 'COMPLETED',
} as const;

export type ContentGenerationJobStep =
  (typeof ContentGenerationJobStep)[keyof typeof ContentGenerationJobStep];

export const JOB_STEP_ORDER: Record<ContentGenerationJobStep, number> = {
  QUEUED: 0,
  SOURCES_SELECTING: 1,
  SOURCES_SELECTED: 2,
  EXTRACTING: 3,
  EVIDENCE_READY: 4,
  DRAFTING: 5,
  DRAFT_SAVED: 6,
  GENERATING_IMAGE: 7,
  ASSEMBLING: 8,
  COMPLETED: 9,
};

export function isJobStepAtLeast(
  current: ContentGenerationJobStep,
  target: ContentGenerationJobStep,
): boolean {
  return JOB_STEP_ORDER[current] >= JOB_STEP_ORDER[target];
}
