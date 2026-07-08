// Source: BAE Architecture §6.2 — Approval Center

import type { ApprovalCenterRow } from "../types/dashboard.types";
import { APPROVAL_DRAFT_FIXTURES } from "./approval-draft-content";
import {
  ApprovalIssueType,
  ApprovalStatus,
  ClaimClassification,
  ClaimSupportStatus,
  PlatformName,
  RiskLevel
} from "../types/enums";

const sharedAuditPrefix = [
  {
    timestamp: "2025-07-10T09:14:00Z",
    status: "INITIATED",
    actor: "Jordan Lee",
    note: "Work packet created — Topic intake"
  },
  {
    timestamp: "2025-07-10T09:45:00Z",
    status: "SOURCE VALIDATED",
    actor: "System",
    note: "IRS Pub 505 — Level 1, Current"
  },
  {
    timestamp: "2025-07-10T14:22:00Z",
    status: "DRAFTED",
    actor: "Jordan Lee",
    note: "Function 7 — Educational Content"
  },
  {
    timestamp: "2025-07-11T08:30:00Z",
    status: "QA PASSED",
    actor: "Priya Sharma",
    note: "Function 20 — all checks clear"
  },
  {
    timestamp: "2025-07-13T10:00:00Z",
    status: "APPROVAL PENDING",
    actor: "System",
    note: "Sent to Marcus Thompson"
  }
] as const;

export const approvalCenterFixture: ApprovalCenterRow[] = [
  {
    id: "f5000001-0000-0000-0000-000000000001",
    workPacketId: "WP-0091",
    versionNumber: 2,
    contentTitle: "Mid-Year Tax Checkup: Are You On Track for 2025?",
    platform: PlatformName.BLOG,
    draftExcerpt:
      "Most small business owners don't realize they're underpaying their 2025 taxes — until Q4 hits. Here's a 3-step mid-year tax checkup...",
    sourceSupport: "IRS Publication 505",
    sourceAuthorityLevel: "PRIMARY",
    sourceFreshness: "CURRENT",
    claimSensitivity: RiskLevel.LOW,
    claimMap: [
      {
        claimText: "$600 threshold applies to TPSOs",
        classification: ClaimClassification.VERIFIED_FACT,
        sourceSupport: "IRS Notice 2023-10",
        status: ClaimSupportStatus.SUPPORTED
      },
      {
        claimText: "Freelancers should track per platform",
        classification: ClaimClassification.PROFESSIONAL_OPINION,
        sourceSupport: "AICPA guidance",
        status: ClaimSupportStatus.SUPPORTED
      },
      {
        claimText: "Penalties may apply if unreported",
        classification: ClaimClassification.INTERPRETED_FACT,
        sourceSupport: "IRC §6721",
        status: ClaimSupportStatus.SUPPORTED
      }
    ],
    ctaText: "Book Your Free Mid-Year Tax Review",
    destinationUrl: "https://peachstatecpa.com/blog",
    reviewerName: "Priya Sharma",
    approverName: "Marcus Thompson",
    approvalStatus: ApprovalStatus.APPROVED,
    submittedAt: "2025-07-13T19:00:00Z",
    evidencePacketId: "EP-0044",
    evidencePacket: {
      evidencePacketId: "EP-0044",
      authorityLevel: "Level 1 — Primary Authority",
      jurisdiction: "Federal",
      sourceFreshness: "Current — verified Jun 2025",
      confidenceClassification: "HIGH",
      permittedClaims: "$600 threshold applies to TPSOs for tax year 2024",
      blockedClaims: "All freelancers owe more tax",
      contradictionStatus: "None found",
      lastValidated: "Jun 10, 2025"
    },
    approvalRecord: {
      approver: "Marcus Thompson",
      timestamp: "2025-07-13T19:42:00Z",
      versionApproved: 2,
      workPacketId: "WP-0091"
    },
    auditTrail: [
      ...sharedAuditPrefix,
      {
        timestamp: "2025-07-13T19:42:00Z",
        status: "APPROVED",
        actor: "Marcus Thompson",
        note: "Marcus Thompson — v2 — timestamp recorded"
      }
    ],
    openIssues: [],
    fullDraftContent: APPROVAL_DRAFT_FIXTURES.midYearTax,
    voiceCheck: {
      status: "PASSED",
      summary: "Professional, direct, authority-appropriate. No flagged phrases."
    },
    confidentialityCheck: {
      status: "CLEAR",
      note: "No client-identifiable information detected"
    }
  },
  {
    id: "f5000001-0000-0000-0000-000000000002",
    workPacketId: "WP-0092",
    versionNumber: 1,
    contentTitle: "New Georgia Income Tax Rate Change — What It Means for Your Business",
    platform: PlatformName.BLOG,
    draftExcerpt:
      "Georgia's flat tax rate transition creates planning opportunities for LLC operators. Before you adjust withholdings, understand these three implications...",
    sourceSupport: "Georgia DOR 2025 Individual Income Tax Guide",
    sourceAuthorityLevel: "PRIMARY",
    sourceFreshness: "CURRENT",
    claimSensitivity: RiskLevel.MODERATE,
    claimMap: [
      {
        claimText: "Georgia flat tax rate transitions in 2025",
        classification: ClaimClassification.VERIFIED_FACT,
        sourceSupport: "Georgia DOR guide",
        status: ClaimSupportStatus.SUPPORTED
      },
      {
        claimText: "LLC operators may adjust estimated payments",
        classification: ClaimClassification.PROFESSIONAL_OPINION,
        sourceSupport: "Georgia DOR + AICPA",
        status: ClaimSupportStatus.SUPPORTED
      }
    ],
    ctaText: "Schedule a Georgia Tax Planning Consultation",
    destinationUrl: "https://peachstatecpa.com/blog",
    reviewerName: "Jordan Lee",
    approverName: "Marcus Thompson",
    approvalStatus: ApprovalStatus.PENDING,
    submittedAt: "2025-07-19T16:00:00Z",
    evidencePacketId: "EP-0051",
    evidencePacket: {
      evidencePacketId: "EP-0051",
      authorityLevel: "Level 1 — Primary Authority",
      jurisdiction: "Georgia",
      sourceFreshness: "Current — verified Jul 2025",
      confidenceClassification: "HIGH",
      permittedClaims: "Georgia flat tax transition planning context",
      blockedClaims: "Guaranteed tax savings from entity change",
      contradictionStatus: "None found",
      lastValidated: "Jul 8, 2025"
    },
    auditTrail: [
      {
        timestamp: "2025-07-18T11:00:00Z",
        status: "INITIATED",
        actor: "Jordan Lee",
        note: "Work packet created — Topic intake"
      },
      {
        timestamp: "2025-07-19T09:30:00Z",
        status: "QA PASSED",
        actor: "Priya Sharma",
        note: "Function 20 — all checks clear"
      },
      {
        timestamp: "2025-07-19T16:00:00Z",
        status: "APPROVAL PENDING",
        actor: "System",
        note: "Sent to Marcus Thompson"
      }
    ],
    openIssues: [],
    fullDraftContent: APPROVAL_DRAFT_FIXTURES.georgiaTax,
    voiceCheck: {
      status: "PASSED",
      summary: "Professional, direct, authority-appropriate. No flagged phrases."
    },
    confidentialityCheck: {
      status: "CLEAR",
      note: "No client-identifiable information detected"
    }
  },
  {
    id: "f5000001-0000-0000-0000-000000000003",
    workPacketId: "WP-0096",
    versionNumber: 1,
    contentTitle: "Q3 Tax Prep Blog",
    platform: PlatformName.BLOG,
    draftExcerpt:
      "Third-quarter estimated payments are due soon. Here's what business owners should verify before filing...",
    sourceSupport: "Rev. Proc. 2019-44",
    sourceAuthorityLevel: "PRIMARY",
    sourceFreshness: "STALE",
    claimSensitivity: RiskLevel.HIGH,
    claimMap: [
      {
        claimText: "Q3 estimated payment due dates",
        classification: ClaimClassification.VERIFIED_FACT,
        sourceSupport: "Rev. Proc. 2019-44",
        status: ClaimSupportStatus.NEEDS_REVIEW
      }
    ],
    ctaText: "Download Q3 Tax Prep Checklist",
    destinationUrl: "https://peachstatecpa.com/broken/q3-checklist",
    reviewerName: "Priya Sharma",
    approverName: "Marcus Thompson",
    approvalStatus: ApprovalStatus.PENDING,
    submittedAt: "2025-07-20T14:00:00Z",
    evidencePacketId: "EP-0062",
    evidencePacket: {
      evidencePacketId: "EP-0062",
      authorityLevel: "Level 1 — Primary Authority",
      jurisdiction: "Federal",
      sourceFreshness: "Stale — Rev. Proc. 2019-44 superseded",
      confidenceClassification: "LOW",
      permittedClaims: "General estimated tax timing education",
      blockedClaims: "Specific 2025 threshold amounts from superseded procedure",
      contradictionStatus: "Superseded source detected",
      lastValidated: "Mar 2024"
    },
    auditTrail: [
      {
        timestamp: "2025-07-20T10:00:00Z",
        status: "APPROVAL PENDING",
        actor: "System",
        note: "Stale source flagged at intake"
      }
    ],
    openIssues: [
      {
        workPacketId: "WP-0096",
        title: "Q3 Tax Prep Blog",
        issueType: ApprovalIssueType.STALE_SOURCE,
        description: "Stale source: Rev. Proc. 2019-44 superseded by Rev. Proc. 2024-15",
        actionNeeded: "Replace source before approval is possible",
        itemId: "f5000001-0000-0000-0000-000000000003"
      }
    ],
    fullDraftContent: APPROVAL_DRAFT_FIXTURES.q3Prep,
    voiceCheck: {
      status: "PASSED",
      summary: "Educational tone maintained. No urgency-driven phrasing detected."
    },
    confidentialityCheck: {
      status: "FLAGGED",
      note: "Client reference in paragraph 3 pending anonymisation review."
    }
  },
  {
    id: "f5000001-0000-0000-0000-000000000004",
    workPacketId: "WP-0088",
    versionNumber: 1,
    contentTitle: "S-Corp Election Guide",
    platform: PlatformName.BLOG,
    draftExcerpt:
      "Thinking about S-Corp election? Understand compensation requirements and reasonable salary rules before you file Form 2553...",
    sourceSupport: "IRS S-Corp guidance",
    sourceAuthorityLevel: "PRIMARY",
    sourceFreshness: "CURRENT",
    claimSensitivity: RiskLevel.ESCALATION_REQUIRED,
    claimMap: [
      {
        claimText: "Reasonable compensation is required for S-Corp owners",
        classification: ClaimClassification.VERIFIED_FACT,
        sourceSupport: "IRS guidance",
        status: ClaimSupportStatus.SUPPORTED
      },
      {
        claimText: "guaranteed tax savings",
        classification: ClaimClassification.SPECULATION,
        sourceSupport: "None",
        status: ClaimSupportStatus.BLOCKED
      }
    ],
    ctaText: "Book S-Corp Strategy Review",
    destinationUrl: "https://peachstatecpa.com/blog",
    reviewerName: "Jordan Lee",
    approverName: "Marcus Thompson",
    approvalStatus: ApprovalStatus.PENDING,
    submittedAt: "2025-07-21T11:30:00Z",
    evidencePacketId: "EP-0070",
    evidencePacket: {
      evidencePacketId: "EP-0070",
      authorityLevel: "Level 1 — Primary Authority",
      jurisdiction: "Federal",
      sourceFreshness: "Current — verified Jul 2025",
      confidenceClassification: "MEDIUM",
      permittedClaims: "Reasonable compensation requirement for S-Corp owners",
      blockedClaims: "guaranteed tax savings",
      contradictionStatus: "Blocked claim detected",
      lastValidated: "Jul 15, 2025"
    },
    auditTrail: [
      {
        timestamp: "2025-07-21T09:00:00Z",
        status: "COMPLIANCE FLAG",
        actor: "System",
        note: "Claim map review — prohibited assertion detected"
      },
      {
        timestamp: "2025-07-21T11:30:00Z",
        status: "APPROVAL PENDING",
        actor: "System",
        note: "Sent to Marcus Thompson"
      }
    ],
    openIssues: [
      {
        workPacketId: "WP-0088",
        title: "S-Corp Election Guide",
        issueType: ApprovalIssueType.BLOCKED_CLAIM,
        description: 'Claim flagged: "guaranteed tax savings" — prohibited assertion',
        actionNeeded: "Revise claim, re-run compliance review",
        itemId: "f5000001-0000-0000-0000-000000000004"
      }
    ],
    fullDraftContent: APPROVAL_DRAFT_FIXTURES.sCorp,
    voiceCheck: {
      status: "FLAGGED",
      summary:
        "Phrase 'act now before it's too late' flagged as urgency-driven. Revised to: 'review before your next filing.'",
      flags: [
        {
          original: "act now before it's too late",
          reason: "Urgency-driven language conflicts with authority tone standards",
          revised: "review before your next filing"
        }
      ]
    },
    confidentialityCheck: {
      status: "RESOLVED",
      note:
        "Reference to 'our Atlanta client who owed $48k' removed. Anonymised."
    }
  }
];
