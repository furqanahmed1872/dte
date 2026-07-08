import type {
  ApprovalIssueType,
  ApprovalStatus,
  AssetType,
  ClaimClassification,
  ClaimSupportStatus,
  ContentType,
  CtaType,
  DestinationStatus,
  DestinationType,
  FreshnessStatus,
  FunnelStage,
  LeadStatus,
  PermissionLevel,
  PlatformName,
  RiskLevel,
  RoleType,
  SourceReliabilityLevel,
  TopicStatus
} from "./enums";
import type { DashboardStatusLabel } from "./status-labels";

export type ExecutiveSummary = {
  pendingApprovalsToday: number;
  scheduledCount: number;
  blockersCount: number;
  performanceSummary: {
    totalImpressions: number;
    totalClicks: number;
    leadsCreated: number;
    snapshotPeriod: string;
  };
  newLeadsCount: number;
  newLeadsPeriodDays: number;
};

export type StatusBreakdownItem = {
  label: DashboardStatusLabel;
  count: number;
};

export type SourceRegistryPanelBreakdown = {
  label: string;
  count: number;
  filterKey: string;
};

export type SourceRegistryPanel = {
  id: string;
  title: string;
  count: number;
  description: string;
  severity?: "default" | "warning" | "danger";
  breakdown?: SourceRegistryPanelBreakdown[];
  action?: "filter-table" | "open-audit-sheet";
};

export type RegistryTableFilter =
  | "all"
  | "approved"
  | "not-approved"
  | "stale"
  | "approval-queue"
  | "ges-citations"
  | "runtime-audit";

export type RuntimeAuditData = {
  fetchLogs: SourceFetchLogSummary[];
  errors: {
    id: string;
    eventType: string;
    severity: string;
    recoveryStatus: string;
    message: string;
    createdAt: string;
  }[];
  breakdown: { fetchLogs: number; unresolvedErrors: number };
};

export type TopicIntakeRow = {
  id: string;
  title: string;
  topicType?: string;
  status: TopicStatus;
  dashboardStatus: DashboardStatusLabel;
  authorityScore: number;
  seoScore: number;
  urgencyScore: number;
  sourceName: string;
  sourceId?: string;
  campaignName?: string;
  createdAt: string;
  generationStatus?: GenerationJobStatus;
  generationJobId?: string;
  generationStepLabel?: string;
  generationAttemptCount?: number;
  generationQueueAhead?: number;
  generationErrorMessage?: string;
  hasEvidence?: boolean;
  hasDraft?: boolean;
  contentAssetId?: string;
  topicCategories?: string[];
  categoryLabel?: string;
};

export type SourceExcerptPreview = {
  fetchLogId?: string;
  sourceRef?: string;
  sourceName: string;
  businessKey: string;
  sourceTier: string | null;
  excerptPreview: string;
  fullExcerpt?: string;
  sourceUrl?: string | null;
  pageTitle?: string | null;
  fetchedAt?: string | null;
  parserUsed?: string | null;
};

export type DraftBlockAttribution = {
  blockIndex: number;
  blockKind: "intro" | "paragraph" | "bullet" | "quote";
  blockText: string;
  sourceRef: string;
  fetchLogId: string;
  businessKey: string;
  sourceName: string;
  pageUrl: string;
  quotedFragment: string;
  excerptHighlightStart: number;
  excerptHighlightEnd: number;
};

export type DraftImageMeta = {
  imageUrl: string;
  altText: string;
  description?: string;
  tags: string[];
  placementKey?: string;
  sectionHeading?: string;
  sortOrder: number;
};

export type GenerationJobStatus = "IDLE" | "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "BLOCKED";

export type ContentQueueRow = {
  id: string;
  topicId?: string;
  title: string;
  contentType: ContentType;
  dashboardStatus: DashboardStatusLabel;
  platformVersions: number;
  approvalStatus: ApprovalStatus;
  riskLevel: RiskLevel;
  campaignName: string;
  topicStatus?: string;
  updatedAt: string;
  workPacketId?: string | null;
  approvalQueueReady?: boolean;
  versionNumber?: number;
  revisionSentAtVersion?: number;
};

export type ContentVersionRow = {
  versionNumber: number;
  contentTitle: string;
  contentSummary: string | null;
  changeType: string;
  changeNote: string | null;
  sourceVersionNumber: number | null;
  createdAt: string;
};

export type ContentDetail = ContentQueueRow & {
  contentSummary: string | null;
  contentBody: string | null;
  evidencePacketId: string | null;
  versionNumber: number;
  topicStatus: string;
  topicTitle: string;
  topicCategories?: string[];
  categoryLabel?: string;
  selectedSources?: SourceExcerptPreview[];
  blockAttributions?: DraftBlockAttribution[];
  images?: DraftImageMeta[];
  warnings: string[];
  ctaId?: string | null;
  destinationId?: string | null;
  ctaText?: string | null;
  ctaType?: string | null;
  destinationName?: string | null;
  destinationUrl?: string | null;
  destinationType?: string | null;
  trackingCode?: string | null;
  funnelStage?: string | null;
  routingStatus?: RoutingStatus;
  heroImageUrl?: string | null;
  versions?: ContentVersionRow[];
  webinarDeliveryPack?: import("@/lib/bae/webinar-delivery-export").WebinarDeliveryPack | null;
  revisionNote?: string | null;
};

export type ApprovalCenterRow = {
  id: string;
  contentTitle: string;
  platform: PlatformName;
  draftExcerpt: string;
  sourceSupport: string;
  sourceAuthorityLevel: string;
  sourceFreshness: string;
  claimSensitivity: RiskLevel;
  claimMap: ClaimMapItem[];
  ctaText: string;
  /** Website listing hub — /blog or /webinars on WEBSITE_URL */
  destinationUrl: string;
  /** Full public URL after publish (hub + slug) */
  platformPostUrl?: string | null;
  destinationStatus?: string | null;
  destinationId?: string | null;
  reviewerName: string;
  approverName: string;
  approvalStatus: ApprovalStatus;
  submittedAt: string;
  workPacketId: string;
  versionNumber: number;
  evidencePacketId: string | null;
  evidencePacket?: EvidencePacketSummary;
  approvalRecord?: ApprovalRecordSummary;
  auditTrail: ApprovalAuditEvent[];
  openIssues: ApprovalIssue[];
  isLocked?: boolean;
  modifiedAfterApproval?: boolean;
  revisionNote?: string;
  fullDraftContent: string;
  voiceCheck: VoiceCheck;
  confidentialityCheck: ConfidentialityCheck;
  contentSummary?: string | null;
  categoryLabel?: string;
  blockAttributions?: DraftBlockAttribution[];
  selectedSources?: SourceExcerptPreview[];
  platformPacks?: Array<{
    platform: string;
    content: string;
    cta: string;
    status: "READY" | "NEEDS_REVIEW";
  }>;
};

export type VoiceCheckFlag = {
  original: string;
  reason: string;
  revised: string;
  acknowledgedAt?: string;
};

export type VoiceCheck = {
  status: "PASSED" | "FLAGGED";
  summary: string;
  flags?: VoiceCheckFlag[];
};

export type ConfidentialityCheck = {
  status: "CLEAR" | "FLAGGED" | "RESOLVED";
  note: string;
};

export type ClaimMapItem = {
  claimText: string;
  classification: ClaimClassification;
  sourceSupport: string;
  status: ClaimSupportStatus;
};

export type ApprovalAuditEvent = {
  timestamp: string;
  status: string;
  actor: string;
  note: string;
};

export type ApprovalIssue = {
  workPacketId: string;
  title: string;
  issueType: ApprovalIssueType;
  description: string;
  actionNeeded: string;
  itemId: string;
};

export type EvidencePacketSummary = {
  evidencePacketId: string;
  authorityLevel: string;
  jurisdiction: string;
  sourceFreshness: string;
  confidenceClassification: string;
  permittedClaims: string;
  blockedClaims: string;
  contradictionStatus: string;
  lastValidated: string;
};

export type ApprovalRecordSummary = {
  approver: string;
  timestamp: string;
  versionApproved: number;
  workPacketId: string;
};

export type ApprovalActionType =
  | "approve"
  | "revision"
  | "hold"
  | "reject"
  | "escalate"
  | "release"
  | "acknowledge_voice";

export type ApprovalRejectReason =
  | "UNSUPPORTED_CLAIM"
  | "BRAND_TONE"
  | "CONFIDENTIALITY_RISK"
  | "CTA_NOT_APPROVED"
  | "OUT_OF_SCOPE"
  | "OTHER";

export type ApprovalActionInput = {
  action: ApprovalActionType;
  revisionNote?: string;
  rejectReason?: ApprovalRejectReason;
  rejectDetail?: string;
};

export type ApprovalReleasePublishResult = {
  contentAssetId: string;
  platformPackId: string;
  papIngestId: string;
  platformPostUrl: string;
  publishStatus: string;
  topicStatus: string | null;
};

export type ApprovalReleaseScheduleIntent = {
  contentAssetId: string;
  platformPackId: string;
  platformName: string;
  contentTitle: string;
};

export type RoutingStatus = "ASSIGNED" | "NEEDS_REVIEW" | "UNASSIGNED";

export type Destination = {
  id: string;
  destinationType: DestinationType;
  destinationName: string;
  destinationUrl: string;
  destinationStatus: DestinationStatus;
  associatedServiceLine: string | null;
  seoCluster: string | null;
  campaignId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type RoutingCtaRow = {
  id: string;
  topicId: string;
  contentTitle: string;
  ctaText: string;
  ctaType: CtaType;
  destinationName: string;
  destinationType: DestinationType;
  destinationUrl: string;
  funnelStage: FunnelStage | string;
  trackingCode: string;
  riskLevel: RiskLevel;
  routingStatus?: RoutingStatus;
  approvalStatus?: string;
  ctaId?: string | null;
  destinationId?: string | null;
};

export type CalendarEvent = {
  id: string;
  platformPackId?: string;
  title: string;
  platform: PlatformName;
  campaignName: string | null;
  scheduledAt: string;
  publishStatus: string;
  scheduleStatus?: string;
  papIngestId?: string | null;
  dashboardStatus?: DashboardStatusLabel;
};

export type PlatformPackRow = {
  id: string;
  contentId?: string;
  contentTitle: string;
  platform: PlatformName;
  platformCopy?: string | null;
  scheduleStatus: string;
  publishStatus: string;
  analyticsStatus: string;
  scheduledAt?: string | null;
  publishedAt?: string | null;
  platformUrl?: string | null;
  papIngestId?: string | null;
  ctaText?: string | null;
  destinationName?: string | null;
  destinationUrl?: string | null;
  trackingCode?: string | null;
  needsReview?: boolean;
  campaignName?: string | null;
};

export type WebAssetApprovalRecord = {
  approver: string;
  approvedAt: string;
  status: string;
};

export type UrlLiveStatus = "live" | "broken" | "unpublished";

export type WebAssetRow = {
  id: string;
  title: string;
  contentType: ContentType;
  url: string;
  seoCluster: string;
  dashboardStatus: DashboardStatusLabel;
  publishedAt?: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  targetAudience?: string | null;
  riskLevel?: RiskLevel | null;
  urlLiveStatus?: UrlLiveStatus;
  internalLinkCount?: number;
  pageSummary?: string | null;
  attributedLeadCount?: number;
  approvalRecord?: WebAssetApprovalRecord | null;
};

export type CrmAttributionRow = {
  id: string;
  leadName: string;
  leadEmail: string;
  leadPhone?: string | null;
  leadStatus: LeadStatus;
  leadSource: string;
  originatingContent: string;
  originatingPlatform: PlatformName;
  originatingCta: string;
  serviceInterest: string;
  consultationDate?: string;
  firstTouchPlatform?: string | null;
  firstTouchContent?: string | null;
  firstTouchDate?: string | null;
  lastTouch?: string | null;
  destinationUrl?: string | null;
  campaignLabel?: string | null;
  ctaLabel?: string | null;
  ctaId?: string | null;
  businessName?: string | null;
  role?: string | null;
  location?: string | null;
  urgency?: string | null;
  qualified?: boolean | null;
  followUpOwner?: string | null;
  notes?: string | null;
  consultationOutcome?: string | null;
  estimatedValue?: number | null;
  revenueConfirmed?: number | null;
  statusUpdatedAt?: string | null;
  capturedAt?: string | null;
};

export type ScreenIssueContext = "web" | "crm";

export type ScreenIssue = {
  id: string;
  context: ScreenIssueContext;
  title: string;
  description: string;
  actionNeeded: string;
  itemId: string;
};

export type KpiMetric = {
  id: string;
  category: string;
  metricName: string;
  metricValue: number;
  metricSource: string;
  snapshotPeriod: string;
};

export type AnalyticsQualityIssue = {
  id: string;
  title: string;
  severity: RiskLevel;
  description: string;
};

export type ArticlePerformanceRow = {
  contentId: string;
  contentTitle: string;
  platformSource: string;
  impressions: number;
  clicks: number;
  clickThroughRate: number;
};

export type AnalyticsDashboardPayload = {
  kpis: KpiMetric[];
  qualityIssues: AnalyticsQualityIssue[];
  articleBreakdown: ArticlePerformanceRow[];
};

export type MediaAssetRow = {
  id: string;
  assetName: string;
  assetType: AssetType;
  approvalStatus: string;
  usageRestriction: string;
  uploadedBy: string;
};

export type GovernanceRole = {
  userName: string;
  email: string;
  roleType: RoleType;
  permissionLevel: PermissionLevel;
  canApprovePublicRelease: boolean;
};

export type GovernanceSetting = {
  id: string;
  label: string;
  value: string;
  description: string;
};

export type SourceIntelligenceRow = {
  id: string;
  businessKey?: string;
  sourceName: string;
  sourceType: string;
  sourceTier?: string;
  approvalState?: string;
  reliability: SourceReliabilityLevel;
  freshness: FreshnessStatus;
  jurisdiction: string;
  claimSupport: string;
  riskNote?: string;
};

export type SourceFetchLogSummary = {
  id: string;
  topicId: string;
  businessKey: string;
  fetchUrl: string;
  contentType: string;
  excerptText?: string | null;
  fetchStatus: string;
  fetchedAt: string;
  httpStatus?: number | null;
};

export type SourceDetail = SourceIntelligenceRow & {
  primaryUrl?: string | null;
  permittedUse?: string | null;
  prohibitedUse?: string | null;
  lastCheckedAt?: string | null;
  recentFetchLogs: SourceFetchLogSummary[];
};

export type SourceIntakeInput = {
  sourceName: string;
  sourceTier: string;
  primaryUrl: string;
  sourceClass: string;
  jurisdiction: string;
  domainUse?: string;
  permittedUse?: string;
  prohibitedUse?: string;
  riskLevel?: string;
};

export type SourceUpdateInput = Partial<SourceIntakeInput> & {
  approvalState?: string;
};

export type QuickQueueItem = {
  id: string;
  title: string;
  status: DashboardStatusLabel | string;
  assignee?: string;
  updatedAt: string;
  href?: string;
};

export type ExecutiveQueues = {
  approvalPending: QuickQueueItem[];
  blocked: QuickQueueItem[];
  newLeads: QuickQueueItem[];
};
