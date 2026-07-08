import type { CrmAttributionRow } from "@/lib/bae/types/dashboard.types";
import { LeadStatus, PlatformName } from "@/lib/bae/types/enums";
import type { Lead } from "./lead.types";

/** Rolling window for BAE executive KPI and quick-queue "New leads". */
export const LEAD_RECENCY_DAYS = 7;

export function filterRecentLeads(leads: Lead[], days = LEAD_RECENCY_DAYS): Lead[] {
  const cutoff = Date.now() - days * 86_400_000;
  return leads
    .filter((lead) => new Date(lead.createdAt).getTime() >= cutoff)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function leadQueueTitle(lead: Lead): string {
  return lead.serviceInterest ? `${lead.fullName} — ${lead.serviceInterest}` : lead.fullName;
}

export function papLeadDetailHref(leadId: string): string {
  return `/dashboard/pap?leadId=${encodeURIComponent(leadId)}`;
}

export function formatLeadRecencyLabel(days = LEAD_RECENCY_DAYS): string {
  return `Last ${days} days · PAP inbound`;
}

export function mapInboundLeadToCrmRow(lead: Lead): CrmAttributionRow {
  return {
    id: lead.id,
    leadName: lead.fullName,
    leadEmail: lead.email,
    leadPhone: lead.phone,
    leadStatus: LeadStatus.CAPTURED,
    leadSource: formatLeadSource(lead.source),
    originatingContent: lead.source,
    originatingPlatform: PlatformName.BLOG,
    originatingCta: "—",
    serviceInterest: lead.serviceInterest ?? "—",
    businessName: lead.companyName,
    notes: lead.message,
    capturedAt: lead.createdAt
  };
}

export function formatLeadReceivedAt(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

export function formatLeadSource(source: string): string {
  const normalized = source.trim();
  if (!normalized) return "Unknown";

  if (normalized === "contact") return "Contact form";

  if (normalized.startsWith("article-")) {
    const slug = normalized.slice("article-".length).replace(/-/g, " ");
    return `Article · ${slug}`;
  }

  return normalized
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function truncateLeadMessage(message: string | null, maxLength = 72): string {
  if (!message?.trim()) return "—";
  const trimmed = message.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength)}…`;
}
