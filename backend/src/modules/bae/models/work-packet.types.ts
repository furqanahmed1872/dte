/** Work packet payload stored on ContentAsset.workPacketData (JSON). */

export type WorkPacketAuditEvent = {
  timestamp: string;
  status: string;
  actor: string;
  note: string;
};

export type WorkPacketVoiceFlag = {
  original: string;
  reason: string;
  revised: string;
  /** Set when a CPA acknowledges the flag after review (approval may proceed). */
  acknowledgedAt?: string;
};

export type WorkPacketVoiceCheck = {
  status: 'PASSED' | 'FLAGGED';
  summary: string;
  flags?: WorkPacketVoiceFlag[];
};

export type WorkPacketConfidentialityCheck = {
  status: 'CLEAR' | 'FLAGGED' | 'RESOLVED';
  note: string;
};

export type WorkPacketClaimMapItem = {
  claimText: string;
  classification: string;
  sourceSupport: string;
  status: 'SUPPORTED' | 'NEEDS_REVIEW' | 'BLOCKED';
};

export type WorkPacketEvidenceSummary = {
  evidencePacketId: string;
  authorityLevel: string;
  jurisdiction: string;
  sourceName: string;
  sourceFreshness: string;
  confidenceClassification: string;
  permittedClaims: string;
  blockedClaims: string;
  contradictionStatus: string;
  lastValidated: string;
};

export type WorkPacketOpenIssue = {
  type: string;
  description: string;
  actionNeeded: string;
};

export type WorkPacketPlatformPackItem = {
  platform: string;
  content: string;
  cta: string;
  status: 'READY' | 'NEEDS_REVIEW';
};

export type WorkPacketContentStrategy = {
  format: string;
  funnelStage: string;
  serviceLine: string;
  primaryPlatform: string;
};

export type WorkPacketData = {
  auditTrail: WorkPacketAuditEvent[];
  voiceCheck: WorkPacketVoiceCheck;
  confidentialityCheck: WorkPacketConfidentialityCheck;
  claimMap: WorkPacketClaimMapItem[];
  claimSensitivity: string;
  openIssues: WorkPacketOpenIssue[];
  evidenceSummary?: WorkPacketEvidenceSummary;
  contentStrategy?: WorkPacketContentStrategy;
  reviewerName: string;
  approverName: string;
  draftExcerpt: string;
  ctaLabel: string;
  ctaDestinationUrl: string;
  platformPacks: WorkPacketPlatformPackItem[];
  qaStatus: 'PASSED' | 'HELD' | 'FAILED';
  submittedAt?: string;
  sourceSupport: string;
  sourceAuthorityLevel: string;
  sourceFreshness: string;
  primaryPlatform: string;
  isLocked?: boolean;
  modifiedAfterApproval?: boolean;
  revisionNote?: string;
  /** Content version when reviewer last sent it back — newer versions mean resubmitted */
  revisionSentAtVersion?: number;
};

export type WorkPacketPipelineResult = {
  contentAssetId: string;
  workPacketId: string;
  qaStatus: 'PASSED' | 'HELD' | 'FAILED';
  approvalQueueReady: boolean;
  warnings: string[];
  openIssues: WorkPacketOpenIssue[];
};
