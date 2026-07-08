export type WebAssetApprovalRecordDto = {
  approver: string;
  approvedAt: string;
  status: string;
};

export type UrlLiveStatusDto = 'live' | 'broken' | 'unpublished';

export type WebAssetRowDto = {
  id: string;
  title: string;
  contentType: string;
  url: string;
  seoCluster: string;
  dashboardStatus: string;
  publishedAt?: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  targetAudience?: string | null;
  riskLevel?: string | null;
  urlLiveStatus?: UrlLiveStatusDto;
  internalLinkCount?: number;
  pageSummary?: string | null;
  attributedLeadCount?: number;
  approvalRecord?: WebAssetApprovalRecordDto | null;
};

export type CrmAttributionRowDto = {
  id: string;
  leadName: string;
  leadEmail: string;
  leadPhone?: string | null;
  leadStatus: string;
  leadSource: string;
  originatingContent: string;
  originatingPlatform: string;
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

export type ScreenIssueDto = {
  id: string;
  context: 'web' | 'crm';
  title: string;
  description: string;
  actionNeeded: string;
  itemId: string;
};
