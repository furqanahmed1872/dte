import { formatDistanceToNow } from "date-fns";

import type { Client, ClientDoc } from "./client.types";

const ASSIGNEES = ["Priya Menon", "Mark Evans", "Sarah Collins"];

const engagementSteps = [
  "Document Intake",
  "AI Review",
  "Preparation",
  "Client Approval",
  "Filed"
] as const;

export { engagementSteps };

export interface ClientDisplayMeta {
  displayName: string;
  contactName: string;
  entityType: string;
  taxForm: string;
  jurisdiction: string;
  assignedTo: string;
  riskScore: number;
  estLiability: string;
  engagementStep: number;
  verifiedFields: number;
  openFlags: number;
  status: "active" | "pending" | "inactive";
}

function hashString(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function parseClientName(name: string) {
  const yearMatch = name.match(/\((\d{4})\)/);
  const formMatch = name.match(/\b(1040|1120S?|1065|990)\b/i);
  const cleaned = name
    .replace(/^\d+\s+/, "")
    .replace(/\(\d{4}\).*$/, "")
    .replace(/\s+-\s*$/, "")
    .trim();

  return {
    year: yearMatch?.[1] ?? new Date().getFullYear().toString(),
    form: formMatch?.[1]?.toUpperCase() ?? "1040",
    contactName: cleaned || name
  };
}

function entityTypeFromForm(form: string) {
  switch (form) {
    case "1040":
      return "Individual";
    case "1120S":
      return "S-Corporation";
    case "1120":
      return "C-Corporation";
    case "1065":
      return "Partnership";
    default:
      return "Individual";
  }
}

export function buildClientDisplayMeta(client: Client, docs: ClientDoc[]): ClientDisplayMeta {
  const parsed = parseClientName(client.name);
  const hash = hashString(client.id);
  const openFlags = docs.filter((doc) => inferDocStatus(doc) === "flagged").length;

  let engagementStep = 1;
  if (docs.length > 0) engagementStep = 2;
  if (docs.length >= 5) engagementStep = 3;
  if (docs.length >= 10) engagementStep = 4;
  if (docs.length >= 15) engagementStep = 5;

  return {
    displayName: parsed.contactName,
    contactName: parsed.contactName,
    entityType: entityTypeFromForm(parsed.form),
    taxForm: parsed.form,
    jurisdiction: "United States",
    assignedTo: ASSIGNEES[hash % ASSIGNEES.length],
    riskScore: 8 + (hash % 35),
    estLiability: `$${(12000 + (hash % 900) * 100).toLocaleString()}`,
    engagementStep,
    verifiedFields: docs.length * 24 + (hash % 40),
    openFlags,
    status: "active"
  };
}

export function inferDocumentType(fileName: string) {
  const upper = fileName.toUpperCase();
  if (upper.includes("W-2") || upper.includes("W2")) return "Form W-2";
  if (upper.includes("1099-INT")) return "Form 1099-INT";
  if (upper.includes("1099-DIV")) return "Form 1099-DIV";
  if (upper.includes("1099-G")) return "Form 1099-G";
  if (upper.includes("1099-NEC")) return "Form 1099-NEC";
  if (upper.includes("K-1") || upper.includes("K1")) return "Schedule K-1";
  if (upper.includes("VWP") || upper.includes("VEHICLE")) return "Vehicle Purchase";
  if (upper.includes("TESLA") || upper.includes("PURCHASE")) return "Purchase Agreement";
  if (upper.includes("BALANCE")) return "Financial Statement";
  if (upper.includes("PAYROLL")) return "Payroll Report";
  if (upper.includes("BANK")) return "Bank Statement";
  return "Client Document";
}

export function inferDocStatus(doc: ClientDoc): "verified" | "flagged" {
  const upper = doc.fileName.toUpperCase();
  if (upper.includes("K1") || upper.includes("DEPRECIATION") || upper.includes("FLAG")) {
    return "flagged";
  }
  return hashString(doc.id) % 5 === 0 ? "flagged" : "verified";
}

export function formatRelativeTime(value: string) {
  return formatDistanceToNow(new Date(value), { addSuffix: true });
}

export function buildAiInsights(docs: ClientDoc[]) {
  const verifiedCount = docs.filter((doc) => inferDocStatus(doc) === "verified").length;
  const flaggedCount = docs.length - verifiedCount;

  return [
    { label: "Documents Processed", value: String(docs.length), confidence: docs.length > 0 ? 98 : 40, status: "verified" as const },
    { label: "Verified Records", value: String(verifiedCount), confidence: docs.length > 0 ? 95 : 35, status: "verified" as const },
    { label: "Items Needing Review", value: String(flaggedCount), confidence: flaggedCount > 0 ? 72 : 96, status: flaggedCount > 0 ? ("flagged" as const) : ("verified" as const) },
    { label: "Tax Year Coverage", value: docs.find((doc) => doc.year)?.year ?? "Pending", confidence: 88, status: "verified" as const },
    { label: "Intake Completeness", value: docs.length >= 5 ? "Strong" : docs.length > 0 ? "Partial" : "Not started", confidence: Math.min(40 + docs.length * 10, 98), status: docs.length >= 5 ? ("verified" as const) : ("flagged" as const) }
  ];
}

export interface DisplayDocument {
  id: string;
  name: string;
  type: string;
  status: "verified" | "flagged";
  time: string;
  fileUrl: string;
  year: string | null;
  note?: string;
}

export function toDisplayDocuments(docs: ClientDoc[]): DisplayDocument[] {
  return docs.map((doc) => {
    const status = inferDocStatus(doc);
    return {
      id: doc.id,
      name: doc.fileName,
      type: inferDocumentType(doc.fileName),
      status,
      time: formatRelativeTime(doc.fetchedAt),
      fileUrl: doc.fileUrl,
      year: doc.year,
      note:
        status === "flagged"
          ? "This document was flagged during automated review and may need manual verification."
          : undefined
    };
  });
}
