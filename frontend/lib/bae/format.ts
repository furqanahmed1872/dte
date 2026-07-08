export function formatBaeDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

export function formatBaeDateTime(value: string) {
  return new Date(value).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function formatPlatformName(platform: string) {
  return platform
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const PUBLISH_PLATFORM_LABELS: Record<string, string> = {
  BLOG: "Blog",
  WEBINAR: "Webinar"
};

/** Stage 1 publish surfaces — blog and webinar only */
export function formatPublishPlatformName(platform: string): string {
  const key = platform.trim().toUpperCase().replace(/\s+/g, "_");
  return PUBLISH_PLATFORM_LABELS[key] ?? PUBLISH_PLATFORM_LABELS.BLOG;
}

export function formatEnumLabel(value: string) {
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const CATEGORY_LABELS: Record<string, string> = {
  TAX_FEDERAL: "Tax (Federal)",
  TAX_STATE: "Tax (State)",
  ACCOUNTING_STANDARDS: "Accounting",
  REGULATORY_COMPLIANCE: "Regulatory",
  ECONOMIC_DATA: "Economic Data",
  FINANCIAL_NEWS: "Financial News",
  BUSINESS_EDUCATION: "Education",
  POLICY_ANALYSIS: "Policy",
  TECHNICAL_RESEARCH: "Research",
  PLATFORM_SEO: "SEO / Platform"
};

export function formatCategoryLabels(categories: string[]): string {
  if (!categories.length) return "—";
  return [...new Set(categories)]
    .map((c) => CATEGORY_LABELS[c] ?? formatEnumLabel(c))
    .join(" / ");
}

/** Compact labels for table badges — avoids column overflow */
export function formatFreshnessLabel(value: string) {
  switch (value) {
    case "NOT_APPLICABLE":
      return "N/A";
    case "REVIEW_REQUIRED":
      return "Review";
    default:
      return formatEnumLabel(value);
  }
}

export function formatFreshnessTitle(value: string) {
  return formatEnumLabel(value);
}

const METRIC_SOURCE_LABELS: Record<string, string> = {
  BAE_INTERNAL: "Content pipeline",
  PAP_BLOG: "Website",
  PAP_INBOUND: "Lead capture",
  PAP_WEBINAR: "Webinar"
};

const METRIC_NAME_LABELS: Record<string, string> = {
  total_impressions: "Total impressions",
  leads_created: "Leads created",
  total_clicks: "Total clicks",
  avg_authority_score: "Average authority score",
  avg_seo_score: "Average SEO score",
  click_to_lead_rate: "Click-to-lead rate",
};

/** Human-readable analytics source — hides internal codes like PAP_BLOG, BAE_INTERNAL */
export function formatMetricSource(source: string): string {
  const trimmed = source.trim();
  if (!trimmed) return "";
  return METRIC_SOURCE_LABELS[trimmed] ?? formatEnumLabel(trimmed.replace(/^PAP_/, ""));
}

export function formatMetricName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "";
  return METRIC_NAME_LABELS[trimmed] ?? formatEnumLabel(trimmed);
}

/** e.g. 2026-W28 → Week 28, 2026 */
export function formatSnapshotPeriod(period: string): string {
  const trimmed = period.trim();
  const weekMatch = trimmed.match(/^(\d{4})-W(\d{1,2})$/i);
  if (weekMatch) {
    return `Week ${Number(weekMatch[2])}, ${weekMatch[1]}`;
  }
  return trimmed;
}
