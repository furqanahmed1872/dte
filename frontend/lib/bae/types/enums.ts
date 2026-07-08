/** Frontend mirrors of backend BAE enums — see backend/src/modules/bae/models/enums.ts */

export const TopicStatus = {
  NEW: "NEW",
  INTAKE: "INTAKE",
  RESEARCH_NEEDED: "RESEARCH_NEEDED",
  DRAFTING: "DRAFTING",
  REVIEW_PENDING: "REVIEW_PENDING",
  REVISION_REQUIRED: "REVISION_REQUIRED",
  APPROVAL_PENDING: "APPROVAL_PENDING",
  APPROVED: "APPROVED",
  SCHEDULED: "SCHEDULED",
  PUBLISHED: "PUBLISHED",
  ANALYTICS_ACTIVE: "ANALYTICS_ACTIVE",
  OPTIMIZATION_REVIEW: "OPTIMIZATION_REVIEW",
  ARCHIVED: "ARCHIVED",
  BLOCKED: "BLOCKED",
  ESCALATED: "ESCALATED",
  HOLD: "HOLD",
  ERROR: "ERROR"
} as const;

export type TopicStatus = (typeof TopicStatus)[keyof typeof TopicStatus];

export const PlatformName = {
  LINKEDIN: "LINKEDIN",
  FACEBOOK: "FACEBOOK",
  INSTAGRAM: "INSTAGRAM",
  TIKTOK: "TIKTOK",
  YOUTUBE: "YOUTUBE",
  X: "X",
  GOOGLE_BUSINESS_PROFILE: "GOOGLE_BUSINESS_PROFILE",
  BLOG: "BLOG",
  WEBINAR: "WEBINAR",
  LANDING_PAGE: "LANDING_PAGE",
  CRM_EMAIL: "CRM_EMAIL"
} as const;

export type PlatformName = (typeof PlatformName)[keyof typeof PlatformName];

export const ContentType = {
  BLOG: "BLOG",
  WEBINAR: "WEBINAR",
  SOCIAL: "SOCIAL",
  LANDING_PAGE: "LANDING_PAGE",
  EMAIL: "EMAIL",
  ALERT: "ALERT",
  GOOGLE_PROFILE: "GOOGLE_PROFILE",
  VIDEO: "VIDEO",
  OTHER: "OTHER"
} as const;

export type ContentType = (typeof ContentType)[keyof typeof ContentType];

export const RiskLevel = {
  LOW: "LOW",
  MODERATE: "MODERATE",
  HIGH: "HIGH",
  CRITICAL: "CRITICAL",
  ESCALATION_REQUIRED: "ESCALATION_REQUIRED"
} as const;

export type RiskLevel = (typeof RiskLevel)[keyof typeof RiskLevel];

export const ApprovalStatus = {
  PENDING: "PENDING",
  UNDER_REVIEW: "UNDER_REVIEW",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  REVISION_REQUIRED: "REVISION_REQUIRED",
  HOLD: "HOLD",
  ESCALATED: "ESCALATED"
} as const;

export type ApprovalStatus = (typeof ApprovalStatus)[keyof typeof ApprovalStatus];

export const LeadStatus = {
  CAPTURED: "CAPTURED",
  UNREVIEWED: "UNREVIEWED",
  QUALIFIED: "QUALIFIED",
  NOT_QUALIFIED: "NOT_QUALIFIED",
  FOLLOW_UP_NEEDED: "FOLLOW_UP_NEEDED",
  CONSULTATION_BOOKED: "CONSULTATION_BOOKED",
  CONSULTATION_COMPLETED: "CONSULTATION_COMPLETED",
  CONVERTED_CLIENT: "CONVERTED_CLIENT",
  NURTURE: "NURTURE",
  CLOSED_NO_FIT: "CLOSED_NO_FIT",
  CONTACTED: "CONTACTED"
} as const;

export type LeadStatus = (typeof LeadStatus)[keyof typeof LeadStatus];

export const ClaimClassification = {
  VERIFIED_FACT: "VERIFIED_FACT",
  INTERPRETED_FACT: "INTERPRETED_FACT",
  EDUCATIONAL_COMMENTARY: "EDUCATIONAL_COMMENTARY",
  PROFESSIONAL_OPINION: "PROFESSIONAL_OPINION",
  HYPOTHETICAL: "HYPOTHETICAL",
  SPECULATION: "SPECULATION",
  HUMOUR_SATIRE: "HUMOUR_SATIRE"
} as const;

export type ClaimClassification = (typeof ClaimClassification)[keyof typeof ClaimClassification];

export const ClaimSupportStatus = {
  SUPPORTED: "SUPPORTED",
  NEEDS_REVIEW: "NEEDS_REVIEW",
  BLOCKED: "BLOCKED"
} as const;

export type ClaimSupportStatus = (typeof ClaimSupportStatus)[keyof typeof ClaimSupportStatus];

export const ApprovalIssueType = {
  STALE_SOURCE: "STALE_SOURCE",
  BLOCKED_CLAIM: "BLOCKED_CLAIM",
  MISSING_EVIDENCE: "MISSING_EVIDENCE",
  CONFIDENTIALITY_FLAG: "CONFIDENTIALITY_FLAG"
} as const;

export type ApprovalIssueType = (typeof ApprovalIssueType)[keyof typeof ApprovalIssueType];

export const FreshnessStatus = {
  CURRENT: "CURRENT",
  AGING: "AGING",
  STALE: "STALE",
  REVIEW_REQUIRED: "REVIEW_REQUIRED",
  EXPIRED: "EXPIRED",
  NOT_APPLICABLE: "NOT_APPLICABLE"
} as const;

export type FreshnessStatus = (typeof FreshnessStatus)[keyof typeof FreshnessStatus];

export const SourceReliabilityLevel = {
  PRIMARY: "PRIMARY",
  HIGH: "HIGH",
  MODERATE: "MODERATE",
  LOW: "LOW",
  NOT_USABLE: "NOT_USABLE"
} as const;

export type SourceReliabilityLevel =
  (typeof SourceReliabilityLevel)[keyof typeof SourceReliabilityLevel];

export const CtaType = {
  BOOK_CONSULTATION: "BOOK_CONSULTATION",
  DOWNLOAD_LEAD_MAGNET: "DOWNLOAD_LEAD_MAGNET",
  VISIT_BLOG: "VISIT_BLOG",
  SCHEDULE_CALL: "SCHEDULE_CALL",
  LEARN_MORE: "LEARN_MORE",
  WATCH_VIDEO: "WATCH_VIDEO",
  DOWNLOAD_GUIDE: "DOWNLOAD_GUIDE",
  CONTACT_PEACH_STATE_CPA: "CONTACT_PEACH_STATE_CPA"
} as const;

export type CtaType = (typeof CtaType)[keyof typeof CtaType];

export const DestinationType = {
  BLOG_ARTICLE: "BLOG_ARTICLE",
  LANDING_PAGE: "LANDING_PAGE",
  BOOKING_PAGE: "BOOKING_PAGE",
  CONTACT_FORM: "CONTACT_FORM",
  LEAD_MAGNET: "LEAD_MAGNET",
  WEBINAR: "WEBINAR",
  SERVICE_PAGE: "SERVICE_PAGE",
  PROOF_BEFORE_AUTOMATION_PAGE: "PROOF_BEFORE_AUTOMATION_PAGE"
} as const;

export type DestinationType = (typeof DestinationType)[keyof typeof DestinationType];

export const DestinationStatus = {
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
  ARCHIVED: "ARCHIVED"
} as const;

export type DestinationStatus = (typeof DestinationStatus)[keyof typeof DestinationStatus];

export const AssetType = {
  IMAGE: "IMAGE",
  VIDEO_CLIP: "VIDEO_CLIP",
  DOCUMENT: "DOCUMENT",
  AUDIO: "AUDIO",
  OTHER: "OTHER"
} as const;

export type AssetType = (typeof AssetType)[keyof typeof AssetType];

export const RoleType = {
  OWNER_CPA: "OWNER_CPA",
  TECHNICAL_BUILDER: "TECHNICAL_BUILDER",
  ADMIN: "ADMIN",
  SUPPORT_USER: "SUPPORT_USER"
} as const;

export type RoleType = (typeof RoleType)[keyof typeof RoleType];

export const PermissionLevel = {
  ADMIN: "ADMIN",
  APPROVER: "APPROVER",
  OPERATOR: "OPERATOR",
  READ_ONLY: "READ_ONLY"
} as const;

export type PermissionLevel = (typeof PermissionLevel)[keyof typeof PermissionLevel];

export const SourceTier = {
  T0: "T0",
  T1: "T1",
  T2: "T2",
  T3: "T3",
  T4: "T4",
  T5: "T5",
  T6: "T6",
  T7: "T7"
} as const;

export type SourceTier = (typeof SourceTier)[keyof typeof SourceTier];

export const RegistryApprovalState = {
  PROPOSED: "PROPOSED",
  DRAFT: "DRAFT",
  APPROVED: "APPROVED",
  RESTRICTED: "RESTRICTED",
  REJECTED: "REJECTED",
  RETIRED: "RETIRED"
} as const;

export type RegistryApprovalState =
  (typeof RegistryApprovalState)[keyof typeof RegistryApprovalState];

export const JurisdictionScope = {
  FEDERAL: "FEDERAL",
  GEORGIA: "GEORGIA",
  STATE_SPECIFIC: "STATE_SPECIFIC",
  LOCAL: "LOCAL",
  MULTI_STATE: "MULTI_STATE",
  INTERNATIONAL: "INTERNATIONAL",
  INTERNAL_ONLY: "INTERNAL_ONLY",
  NOT_APPLICABLE: "NOT_APPLICABLE"
} as const;

export type JurisdictionScope = (typeof JurisdictionScope)[keyof typeof JurisdictionScope];

export const FUNNEL_STAGES = [
  "Awareness",
  "Education",
  "Trust Building",
  "Conversion",
  "Nurture",
  "Optimization"
] as const;

export type FunnelStage = (typeof FUNNEL_STAGES)[number];
