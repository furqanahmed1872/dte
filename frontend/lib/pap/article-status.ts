import type { PapArticleRow } from "@/lib/pap/types/articles.types";

function platformLabel(platform: PapArticleRow["platform"]): string {
  return platform === "WEBINAR" ? "Webinar" : "Blog";
}

export function papContentTypeLabel(platform: PapArticleRow["platform"]): string {
  return platformLabel(platform);
}

export function formatArticleMeta(row: PapArticleRow): string {
  const parts = [
    platformLabel(row.platform),
    row.seoCluster ?? null,
    new Date(row.ingestedAt).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    }),
    `${row.sourceLabel}-generated`
  ].filter((part): part is string => Boolean(part));
  return parts.join(" · ");
}

export function articleStatusLabel(row: PapArticleRow): string {
  if (row.status === "PUBLISHED") return "Published";
  if (row.status === "FAILED") return "Publish failed";
  if (row.scheduledAt && new Date(row.scheduledAt) > new Date()) return "Scheduled";
  return "Awaiting publish";
}

export function articleStatusVariant(
  row: PapArticleRow
): "default" | "secondary" | "destructive" | "outline" {
  if (row.status === "PUBLISHED") return "default";
  if (row.status === "FAILED") return "destructive";
  if (row.scheduledAt && new Date(row.scheduledAt) > new Date()) return "secondary";
  return "outline";
}

export function countByStatus(rows: PapArticleRow[]) {
  return {
    awaiting: rows.filter((r) => r.status === "PENDING").length,
    published: rows.filter((r) => r.status === "PUBLISHED").length,
    failed: rows.filter((r) => r.status === "FAILED").length,
  };
}

export function isArticlePublishable(row: PapArticleRow): boolean {
  return row.status === "PENDING" || row.status === "FAILED";
}
