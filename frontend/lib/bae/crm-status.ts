import { LeadStatus } from "./types/enums";

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  CAPTURED: "Captured",
  UNREVIEWED: "Unreviewed",
  QUALIFIED: "Qualified",
  NOT_QUALIFIED: "Not Qualified",
  FOLLOW_UP_NEEDED: "Follow-Up Needed",
  CONSULTATION_BOOKED: "Consultation Booked",
  CONSULTATION_COMPLETED: "Consultation Completed",
  CONVERTED_CLIENT: "Converted Client",
  NURTURE: "Nurture",
  CLOSED_NO_FIT: "Closed/No Fit",
  CONTACTED: "Contacted"
};

export const LEAD_STATUS_ORDER: LeadStatus[] = [
  LeadStatus.CAPTURED,
  LeadStatus.UNREVIEWED,
  LeadStatus.QUALIFIED,
  LeadStatus.NOT_QUALIFIED,
  LeadStatus.FOLLOW_UP_NEEDED,
  LeadStatus.CONSULTATION_BOOKED,
  LeadStatus.CONSULTATION_COMPLETED,
  LeadStatus.CONVERTED_CLIENT,
  LeadStatus.NURTURE,
  LeadStatus.CLOSED_NO_FIT,
  LeadStatus.CONTACTED
];

export const LEAD_STATUS_STYLES: Record<LeadStatus, string> = {
  CAPTURED: "border-border bg-muted text-muted-foreground",
  UNREVIEWED: "border-border bg-muted text-muted-foreground",
  QUALIFIED: "border-blue-200 bg-blue-50 text-blue-700",
  NOT_QUALIFIED: "border-[#f5c4b8] bg-[#fff0eb] text-[#993C1D]",
  FOLLOW_UP_NEEDED: "border-[#f0d78a] bg-[#FFF8E1] text-[#BA7517]",
  CONSULTATION_BOOKED: "border-purple-200 bg-purple-50 text-purple-700",
  CONSULTATION_COMPLETED: "border-teal-200 bg-teal-50 text-teal-700",
  CONVERTED_CLIENT: "border-[#9fd4c4] bg-[#e8f5f0] text-[#0F6E56]",
  NURTURE: "border-blue-200 bg-blue-50 text-blue-700",
  CLOSED_NO_FIT: "border-border bg-muted/60 text-muted-foreground",
  CONTACTED: "border-border bg-muted text-muted-foreground"
};

export function formatLeadStatusLabel(status: LeadStatus): string {
  return LEAD_STATUS_LABELS[status] ?? status;
}
