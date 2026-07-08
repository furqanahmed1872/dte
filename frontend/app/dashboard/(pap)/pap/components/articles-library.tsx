"use client";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { PapArticleRow } from "@/lib/pap/types/articles.types";
import {
  articleStatusLabel,
  articleStatusVariant,
  formatArticleMeta,
  papContentTypeLabel
} from "@/lib/pap/article-status";
import { ArticlePublishButton } from "./article-publish-button";

export function ArticlesLibrary({
  rows,
  isLoading,
  publishingId = null,
  onSelect,
  onPublish
}: {
  rows: PapArticleRow[];
  isLoading?: boolean;
  publishingId?: string | null;
  onSelect: (row: PapArticleRow) => void;
  onPublish?: (row: PapArticleRow) => void;
}) {
  if (isLoading) {
    return (
      <div
        className="divide-y rounded-xl border bg-card"
        role="status"
        aria-busy="true"
        aria-label="Loading content library">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="h-5 w-16 shrink-0" />
            <Skeleton className="h-5 w-20 shrink-0" />
          </div>
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <p className="text-muted-foreground py-8 text-sm">
        No content in the PAP queue yet. Approve and schedule in Approvals — scheduled
        items appear here before they go live.
      </p>
    );
  }

  return (
    <div className="divide-y rounded-xl border bg-card">
      {rows.map((row) => (
        <button
          key={row.id}
          type="button"
          className="hover:bg-muted/40 flex w-full items-center gap-3 px-4 py-3 text-left transition-colors"
          onClick={() => onSelect(row)}>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{row.title}</p>
            <p className="text-muted-foreground truncate text-xs">{formatArticleMeta(row)}</p>
          </div>
          <Badge variant="outline" className="shrink-0">
            {papContentTypeLabel(row.platform)}
          </Badge>
          <Badge variant={articleStatusVariant(row)} className="shrink-0">
            {articleStatusLabel(row)}
          </Badge>
          {onPublish ? (
            <ArticlePublishButton
              row={row}
              publishingId={publishingId}
              onPublish={onPublish}
            />
          ) : null}
        </button>
      ))}
    </div>
  );
}
