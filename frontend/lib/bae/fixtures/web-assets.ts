// Source: BAE Architecture §6.1 #9 — Website / Blog / Landing Page View

import type { WebAssetRow } from "../types/dashboard.types";
import { ContentType, RiskLevel } from "../types/enums";

export const webAssetsFixture: WebAssetRow[] = [
  {
    id: "f3000001-0000-0000-0000-000000000001",
    title: "Mid-Year Tax Checkup: Are You On Track for 2025?",
    contentType: ContentType.BLOG,
    url: "https://peachstatecpa.com/blog/mid-year-tax-checkup-2025",
    seoCluster: "georgia-small-business-tax",
    dashboardStatus: "Analytics Active",
    publishedAt: "2025-07-14T08:00:45Z",
    ctaLabel: "Book Free Tax Review",
    ctaUrl: "https://peachstatecpa.com/blog",
    targetAudience: "S-Corp Owners",
    riskLevel: RiskLevel.LOW,
    internalLinkCount: 3,
    pageSummary:
      "Educational blog post on mid-year tax planning for Georgia small business owners with CTA to free tax review.",
    attributedLeadCount: 2,
    approvalRecord: {
      approver: "Derek Grills, CPA",
      approvedAt: "2025-07-10T14:30:00Z",
      status: "Approved for publish"
    }
  },
  {
    id: "f0000001-0000-0000-0000-000000000001",
    title: "Peach State CPA — Free Tax Review Booking",
    contentType: ContentType.LANDING_PAGE,
    url: "https://peachstatecpa.com/blog",
    seoCluster: "georgia-small-business-tax",
    dashboardStatus: "Published",
    publishedAt: "2025-06-01T10:00:00Z",
    ctaLabel: "Schedule Consultation",
    ctaUrl: "https://peachstatecpa.com/blog",
    targetAudience: "Small Business Owners",
    riskLevel: RiskLevel.LOW,
    internalLinkCount: 2,
    pageSummary: "Primary booking landing page for free tax review consultations.",
    attributedLeadCount: 5,
    approvalRecord: {
      approver: "Derek Grills, CPA",
      approvedAt: "2025-05-28T09:00:00Z",
      status: "Approved for publish"
    }
  },
  {
    id: "web-003",
    title: "Proof Before Automation — Book Page",
    contentType: ContentType.LANDING_PAGE,
    url: "https://peachstatecpa.com/proof-before-automation",
    seoCluster: "authority-trust",
    dashboardStatus: "Published",
    publishedAt: "2025-05-15T12:00:00Z",
    ctaLabel: "Learn About Proof Before Automation",
    ctaUrl: "https://peachstatecpa.com/proof-before-automation",
    targetAudience: "Business Owners",
    riskLevel: RiskLevel.MODERATE,
    internalLinkCount: 0,
    pageSummary: "Authority landing page explaining the Proof Before Automation methodology.",
    attributedLeadCount: 1,
    approvalRecord: {
      approver: "Derek Grills, CPA",
      approvedAt: "2025-05-12T11:00:00Z",
      status: "Approved for publish"
    }
  },
  {
    id: "web-004",
    title: "Georgia Tax Planning Checklist — Lead Magnet",
    contentType: ContentType.LANDING_PAGE,
    url: "https://peachstatecpa.com/resources/ga-tax-checklist",
    seoCluster: "georgia-small-business-tax",
    dashboardStatus: "Drafting",
    ctaLabel: null,
    ctaUrl: null,
    targetAudience: "Georgia Taxpayers",
    riskLevel: RiskLevel.MODERATE,
    internalLinkCount: 1,
    pageSummary: "Lead magnet checklist page — draft pending CTA assignment.",
    attributedLeadCount: 0,
    approvalRecord: null
  },
  {
    id: "web-005",
    title: "S-Corp Reasonable Compensation Guide",
    contentType: ContentType.BLOG,
    url: "https://peachstatecpa.com/blog/s-corp-reasonable-compensation",
    seoCluster: "entity-compensation",
    dashboardStatus: "Approved",
    ctaLabel: "Download Owner Strategy Checklist",
    ctaUrl: "https://peachstatecpa.com/resources/owner-strategy-checklist",
    targetAudience: "S-Corp Owners",
    riskLevel: RiskLevel.HIGH,
    internalLinkCount: 4,
    pageSummary: "Authority article on S-Corp reasonable compensation — approved, awaiting schedule.",
    attributedLeadCount: 0,
    approvalRecord: {
      approver: "Derek Grills, CPA",
      approvedAt: "2025-07-18T16:00:00Z",
      status: "Approved — pending schedule"
    }
  },
  {
    id: "web-006",
    title: "Q3 Tax Planning Webinar Registration",
    contentType: ContentType.LANDING_PAGE,
    url: "https://peachstatecpa.com/webinars/q3-tax-planning",
    seoCluster: "georgia-small-business-tax",
    dashboardStatus: "Scheduled",
    publishedAt: "2025-08-01T08:00:00Z",
    ctaLabel: "Register for Webinar",
    ctaUrl: "https://peachstatecpa.com/webinars/q3-tax-planning",
    targetAudience: "Small Business Owners",
    riskLevel: RiskLevel.LOW,
    internalLinkCount: 2,
    pageSummary: "Scheduled webinar registration page for Q3 tax planning.",
    attributedLeadCount: 0,
    approvalRecord: {
      approver: "Derek Grills, CPA",
      approvedAt: "2025-07-20T10:00:00Z",
      status: "Approved — scheduled"
    }
  },
  {
    id: "web-007",
    title: "IRS Notice Response Checklist",
    contentType: ContentType.BLOG,
    url: "https://peachstatecpa.com/blog/irs-notice-response-checklist",
    seoCluster: "irs-resolution",
    dashboardStatus: "Blocked/Error",
    ctaLabel: "Get IRS Notice Review",
    ctaUrl: "https://peachstatecpa.com/irs-notice-review",
    targetAudience: "IRS Notice Recipients",
    riskLevel: RiskLevel.HIGH,
    internalLinkCount: 1,
    pageSummary: "Blocked pending source review for IRS procedural claims.",
    attributedLeadCount: 0,
    approvalRecord: null
  },
  {
    id: "web-008",
    title: "2024 Year-End Tax Tips (Archived)",
    contentType: ContentType.BLOG,
    url: "https://peachstatecpa.com/blog/2024-year-end-tax-tips",
    seoCluster: "georgia-small-business-tax",
    dashboardStatus: "Archived",
    publishedAt: "2024-11-15T08:00:00Z",
    ctaLabel: "Book Free Tax Review",
    ctaUrl: "https://peachstatecpa.com/blog",
    targetAudience: "Small Business Owners",
    riskLevel: RiskLevel.LOW,
    internalLinkCount: 2,
    pageSummary: "Archived seasonal content — retained for attribution history.",
    attributedLeadCount: 3,
    approvalRecord: {
      approver: "Derek Grills, CPA",
      approvedAt: "2024-11-10T09:00:00Z",
      status: "Archived"
    }
  }
];
