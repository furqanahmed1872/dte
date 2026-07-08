"use client";

import * as React from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import type {
  DraftBlockAttribution,
  SourceExcerptPreview
} from "@/lib/bae/types/dashboard.types";
import { getDraftReadStats } from "@/lib/bae/approval-center-helpers";
import { BlogDraftPreviewPanel } from "../blog-draft-preview-panel";
import { cn } from "@/lib/utils";

type ApprovalDraftViewerProps = {
  excerpt: string;
  fullDraftContent: string;
  contentTitle?: string;
  contentSummary?: string | null;
  categoryLabel?: string;
  versionNumber?: number;
  blockAttributions?: DraftBlockAttribution[];
  selectedSources?: SourceExcerptPreview[];
  variant?: "default" | "sidebar";
  reviewContext?: boolean;
  /** Fill parent height in approval sidebar (scroll inside preview) */
  fillHeight?: boolean;
};

export function ApprovalDraftViewer({
  excerpt,
  fullDraftContent,
  contentTitle,
  contentSummary,
  categoryLabel,
  versionNumber,
  blockAttributions = [],
  selectedSources = [],
  variant = "default",
  reviewContext = false,
  fillHeight = false
}: ApprovalDraftViewerProps) {
  const [expanded, setExpanded] = React.useState(false);
  const [showFullText, setShowFullText] = React.useState(false);
  const stats = React.useMemo(() => getDraftReadStats(fullDraftContent), [fullDraftContent]);

  const previewPanel = fullDraftContent ? (
    <BlogDraftPreviewPanel
      markdown={fullDraftContent}
      titleFallback={contentTitle}
      excerptFallback={contentSummary ?? excerpt}
      categoryLabel={categoryLabel}
      versionNumber={versionNumber}
      blockAttributions={blockAttributions}
      sourceExcerpts={selectedSources}
      reviewContext={reviewContext}
    />
  ) : (
    <p className="text-muted-foreground text-sm">No article text yet.</p>
  );

  if (variant === "sidebar") {
    return (
      <section className={cn("flex flex-col gap-3", fillHeight && "min-h-0 flex-1")}>
        <p className="text-muted-foreground shrink-0 text-sm">
          How it will look on the website · ~{stats.readMinutes} min read
        </p>

        <div
          className={cn(
            "overflow-hidden rounded-xl border bg-white shadow-sm",
            fillHeight ? "min-h-0 flex-1" : "max-h-[min(52vh,36rem)]"
          )}>
          <div className={cn("overflow-y-auto overscroll-contain", fillHeight ? "h-full" : "max-h-full")}>
            {previewPanel}
          </div>
        </div>

        <button
          type="button"
          className="text-muted-foreground hover:text-foreground shrink-0 flex w-full items-center justify-center gap-1.5 rounded-lg border bg-white py-2 text-sm transition-colors"
          onClick={() => setShowFullText((v) => !v)}>
          {showFullText ? (
            <>
              <ChevronUp className="size-4" />
              Hide editor text
            </>
          ) : (
            <>
              <ChevronDown className="size-4" />
              Show editor text
            </>
          )}
        </button>

        {showFullText ? (
          <div className="shrink-0 rounded-xl border bg-white p-4">
            <p className="text-muted-foreground mb-2 text-xs">
              Full draft with source notes — for your records only.
            </p>
            <pre className="max-h-48 overflow-y-auto text-sm leading-relaxed whitespace-pre-wrap">
              {fullDraftContent || "No article text yet."}
            </pre>
          </div>
        ) : null}
      </section>
    );
  }

  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide">Preview</p>
      <p className="text-sm leading-relaxed">{excerpt}</p>

      <Collapsible open={expanded} onOpenChange={setExpanded} className="mt-2">
        {!expanded && (
          <button
            type="button"
            className="text-xs font-medium text-[#0F6E56] hover:underline"
            onClick={() => setExpanded(true)}>
            Read full article ↓
          </button>
        )}

        <CollapsibleContent>
          <div className="mt-1 overflow-hidden rounded-md border bg-[#FAFAF8]">
            <div className="flex shrink-0 items-center justify-between border-b px-3 py-2">
              <span className="text-xs font-semibold text-[#5F5E5A]">Website preview</span>
              <span className="text-muted-foreground text-xs">~{stats.readMinutes} min read</span>
            </div>

            <div className="max-h-[min(28rem,50vh)] overflow-y-auto overscroll-contain scroll-smooth p-3">
              {previewPanel}
            </div>

            <div className="shrink-0 border-t px-3 py-2">
              <button
                type="button"
                className="text-xs font-medium text-[#0F6E56] hover:underline"
                onClick={() => setExpanded(false)}>
                Close ↑
              </button>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
