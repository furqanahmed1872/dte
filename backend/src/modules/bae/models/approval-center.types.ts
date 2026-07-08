import type { WorkPacketData } from './work-packet.types';

export type ApprovalCenterRowDto = {
  id: string;
  contentTitle: string;
  platform: string;
  draftExcerpt: string;
  sourceSupport: string;
  sourceAuthorityLevel: string;
  sourceFreshness: string;
  claimSensitivity: string;
  claimMap: Array<{
    claimText: string;
    classification: string;
    sourceSupport: string;
    status: string;
  }>;
  ctaText: string;
  destinationUrl: string;
  /** Full public article URL after publish (hub URL + slug). */
  platformPostUrl?: string | null;
  destinationStatus?: string | null;
  destinationId?: string | null;
  reviewerName: string;
  approverName: string;
  approvalStatus: string;
  submittedAt: string;
  workPacketId: string;
  versionNumber: number;
  evidencePacketId: string | null;
  evidencePacket?: {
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
  approvalRecord?: {
    approver: string;
    timestamp: string;
    versionApproved: number;
    workPacketId: string;
  };
  auditTrail: Array<{
    timestamp: string;
    status: string;
    actor: string;
    note: string;
  }>;
  openIssues: Array<{
    workPacketId: string;
    title: string;
    issueType: string;
    description: string;
    actionNeeded: string;
    itemId: string;
  }>;
  isLocked?: boolean;
  modifiedAfterApproval?: boolean;
  revisionNote?: string;
  fullDraftContent: string;
  voiceCheck: WorkPacketData['voiceCheck'];
  confidentialityCheck: WorkPacketData['confidentialityCheck'];
  platformPacks?: WorkPacketData['platformPacks'];
  blockAttributions?: Array<{
    blockIndex: number;
    blockKind: string;
    blockText: string;
    sourceRef: string;
    fetchLogId: string;
    businessKey: string;
    sourceName: string;
    pageUrl: string;
    quotedFragment: string;
    excerptHighlightStart: number;
    excerptHighlightEnd: number;
  }>;
  selectedSources?: Array<{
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
  }>;
  contentSummary?: string | null;
  categoryLabel?: string;
};

export type ApprovalActionInputDto = {
  action: 'approve' | 'revision' | 'hold' | 'reject' | 'escalate' | 'release';
  revisionNote?: string;
  rejectReason?: string;
  rejectDetail?: string;
};
