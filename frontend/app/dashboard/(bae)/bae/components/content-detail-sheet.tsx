"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, FileText, Loader2, RefreshCw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { ContentDetail } from "@/lib/bae/types/dashboard.types";
import { formatEnumLabel, formatCategoryLabels } from "@/lib/bae/format";
import { buildApprovalsHref, canLinkToApprovals } from "@/lib/bae/approval-navigation";
import { BaeStatusBadge } from "./bae-status-badge";
import { BlogDraftPreviewPanel } from "./blog-draft-preview-panel";
import { WebinarDeliveryPanel } from "./webinar-delivery-panel";
import { formatRegenerateButtonLabel } from "@/lib/bae/format-job-progress";
import { cn } from "@/lib/utils";
import { BAE_DETAIL_SHEET_CLASS } from "./ux/bae-detail-panel.constants";

/** Show version history when there is more than one saved version. */
function showVersionHistory(versionCount: number, activeVersion?: number): boolean {
  return versionCount >= 2 || (activeVersion ?? 1) > 1;
}

function versionHistoryLabel(changeType: string, versionNumber: number): string {
  if (versionNumber === 1 || changeType === "INITIAL") return "Original draft";
  return "Regenerated";
}

function isPlaceholderMeta(value: string | null | undefined): boolean {
  if (!value?.trim()) return true;
  return value.trim() === "—" || value.trim() === "-";
}

function contentDetailSubtitle(detail: ContentDetail): string {
  const parts = [
    detail.categoryLabel ?? formatCategoryLabels(detail.topicCategories ?? []),
    !isPlaceholderMeta(detail.campaignName) ? detail.campaignName : null,
    `${formatEnumLabel(detail.riskLevel)} risk`,
  ].filter((p): p is string => Boolean(p?.trim()));
  return parts.join(" · ");
}

type ContentDetailSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  detail: ContentDetail | null;
  loading: boolean;
  regenerating?: boolean;
  imagesGenerating?: boolean;
  rollingBack?: boolean;
  sectionRegenerating?: boolean;
  onRegenerate?: () => void;
  onRollback?: (targetVersion: number) => void;
  onRegenerateSection?: (selectedText: string, instruction?: string) => Promise<void>;
  sectionRegenError?: string | null;
  onClearSectionRegenError?: () => void;
};

export function ContentDetailSheet({
  open,
  onOpenChange,
  detail,
  loading,
  regenerating = false,
  imagesGenerating = false,
  rollingBack = false,
  sectionRegenerating = false,
  onRegenerate,
  onRollback,
  onRegenerateSection,
  sectionRegenError,
  onClearSectionRegenError
}: ContentDetailSheetProps) {
  const [view, setView] = useState<"preview" | "markdown">("preview");

  const versions = detail?.versions ?? [];
  const showVersions = detail ? showVersionHistory(versions.length, detail.versionNumber) : false;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className={cn(BAE_DETAIL_SHEET_CLASS)}
      >
        {loading ? (
          <div className="space-y-4 p-4 pt-10">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : detail ? (
          <>
            <SheetHeader className="shrink-0 border-b pb-4">
              <div className="flex flex-wrap items-center gap-2 pr-8">
                <Badge variant="outline">{formatEnumLabel(detail.contentType)}</Badge>
                <Badge variant="secondary">v{detail.versionNumber}</Badge>
                {/* {detail.workPacketId ? (
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {detail.workPacketId}
                  </Badge>
                ) : null} */}
                <BaeStatusBadge status={detail.dashboardStatus} />
              </div>
              <SheetTitle className="text-left text-base leading-snug">{detail.title}</SheetTitle>
              <SheetDescription className="text-left">
                {contentDetailSubtitle(detail)}
              </SheetDescription>
            </SheetHeader>

            {imagesGenerating ? (
              <div className="bg-muted/60 text-muted-foreground flex shrink-0 items-center gap-2 border-b px-4 py-2 text-xs">
                <Loader2 className="size-3.5 animate-spin" />
                Generating images — preview updates automatically when they are ready.
              </div>
            ) : null}

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
              {detail.contentType === "WEBINAR" && detail.webinarDeliveryPack ? (
                <WebinarDeliveryPanel
                  title={detail.title}
                  pack={detail.webinarDeliveryPack}
                  heroImageUrl={detail.heroImageUrl}
                  contentAssetId={detail.id}
                />
              ) : null}

              {detail.contentType === "WEBINAR" &&
              !detail.webinarDeliveryPack &&
              (regenerating || imagesGenerating) ? (
                <section className="bg-muted/40 flex items-center gap-2 rounded-md border px-4 py-3 text-sm">
                  <Loader2 className="text-muted-foreground size-4 shrink-0 animate-spin" />
                  <span className="text-muted-foreground">
                    Generating presenter script and slide deck with this webinar…
                  </span>
                </section>
              ) : null}

              {detail.contentType === "WEBINAR" && detail.webinarDeliveryPack ? <Separator /> : null}

              {detail.contentSummary ? (
                <section className="space-y-2">
                  <h3 className="text-sm font-medium">Summary</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{detail.contentSummary}</p>
                </section>
              ) : null}

              {showVersions ? (
                <section className="space-y-2">
                  <h3 className="flex items-center gap-2 text-sm font-medium">
                    Versions
                    {rollingBack ? <Loader2 className="text-muted-foreground size-3.5 animate-spin" /> : null}
                  </h3>
                  <div className="flex max-h-28 flex-wrap gap-2 overflow-y-auto pr-1">
                    {versions.map((v) => {
                      const isActive = v.versionNumber === detail.versionNumber;
                      const label = versionHistoryLabel(v.changeType, v.versionNumber);
                      return (
                        <button
                          key={v.versionNumber}
                          type="button"
                          disabled={rollingBack || isActive || !onRollback}
                          onClick={() => onRollback?.(v.versionNumber)}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors",
                            isActive
                              ? "border-neutral-800 bg-neutral-900 text-white shadow-sm dark:border-neutral-200 dark:bg-neutral-100 dark:text-neutral-900"
                              : "border-border bg-card text-foreground hover:border-neutral-400 hover:bg-muted",
                            !isActive && onRollback && !rollingBack && "cursor-pointer",
                            (rollingBack || isActive || !onRollback) && "cursor-default"
                          )}
                        >
                          <span className="font-mono font-semibold">v{v.versionNumber}</span>
                          <span
                            className={cn(
                              "font-sans",
                              isActive
                                ? "text-white/90 dark:text-neutral-700"
                                : "text-muted-foreground"
                            )}
                          >
                            {label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-muted-foreground text-xs">
                    Click a version to view that draft.
                  </p>
                </section>
              ) : null}

              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-medium">
                    {detail.contentType === "WEBINAR" ? "Webinar detail page" : "Draft"}
                  </h3>
                  <div className="flex items-center gap-2">
                    {onRegenerate ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={regenerating}
                        onClick={onRegenerate}
                      >
                        {regenerating ? (
                          <Loader2 className="mr-2 size-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="mr-2 size-3.5" />
                        )}
                        {formatRegenerateButtonLabel(regenerating, detail.contentType)}
                      </Button>
                    ) : null}
                  </div>
                </div>

                <Tabs value={view} onValueChange={(v) => setView(v as "preview" | "markdown")}>
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="preview" className="gap-1.5">
                      <Eye className="size-3.5" />
                      CPA preview
                    </TabsTrigger>
                    <TabsTrigger value="markdown" className="gap-1.5">
                      <FileText className="size-3.5" />
                      BAE markdown
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="preview" className="mt-3">
                    {detail.contentBody ? (
                      <BlogDraftPreviewPanel
                        markdown={detail.contentBody}
                        categoryLabel={detail.categoryLabel ?? formatCategoryLabels(detail.topicCategories ?? [])}
                        excerptFallback={detail.contentSummary ?? undefined}
                        titleFallback={detail.title}
                        versionNumber={detail.versionNumber}
                        heroImageUrl={detail.heroImageUrl}
                        contentAssetId={detail.id}
                        sourceExcerpts={detail.selectedSources}
                        blockAttributions={detail.blockAttributions}
                        images={detail.images}
                        onRegenerateSection={onRegenerateSection}
                        sectionRegenerating={sectionRegenerating}
                        sectionRegenError={sectionRegenError}
                        onClearSectionRegenError={onClearSectionRegenError}
                      />
                    ) : (
                      <p className="text-muted-foreground text-sm">No draft body yet.</p>
                    )}
                  </TabsContent>

                  <TabsContent value="markdown" className="mt-3">
                    <div className="bg-muted/40 max-h-[55vh] overflow-y-auto rounded-md border p-4">
                      <pre className="text-sm leading-relaxed whitespace-pre-wrap font-sans">
                        {detail.contentBody ?? "No draft body yet."}
                      </pre>
                    </div>
                    <p className="text-muted-foreground mt-2 text-xs">
                      Includes source lines and evidence register for CPA review.
                    </p>
                  </TabsContent>
                </Tabs>
              </section>

              <Separator />

              {detail.selectedSources && detail.selectedSources.length > 0 ? (
                <section className="space-y-2">
                  <h3 className="text-sm font-medium">Sources & evidence excerpts</h3>
                  <ul className="space-y-3">
                    {detail.selectedSources.map((src) => (
                      <li key={src.fetchLogId ?? src.businessKey} className="rounded-md border p-3 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium">{src.sourceName}</p>
                            {src.sourceRef ? (
                              <Badge variant="outline" className="text-[10px] font-normal">
                                {src.sourceRef}
                              </Badge>
                            ) : null}
                          </div>
                          {src.sourceUrl ? (
                            <a
                              href={src.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary text-xs hover:underline"
                            >
                              {(() => {
                                try {
                                  return new URL(src.sourceUrl).hostname.replace(/^www\./, "");
                                } catch {
                                  return "View page";
                                }
                              })()}
                            </a>
                          ) : null}
                        </div>
                        {src.pageTitle ? (
                          <p className="text-muted-foreground mt-1 text-xs">{src.pageTitle}</p>
                        ) : null}
                        <p className="text-muted-foreground mt-2 line-clamp-6 text-xs leading-relaxed">
                          {src.fullExcerpt ?? src.excerptPreview}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <Separator />

              <section className="space-y-2 text-sm">
                <h3 className="font-medium">Provenance</h3>
                <p className="text-muted-foreground">
                  Topic: <span className="text-foreground">{detail.topicTitle}</span> (
                  {formatEnumLabel(detail.topicStatus)})
                </p>
                <p className="text-muted-foreground">
                  Evidence packet:{" "}
                  <span className="text-foreground font-mono text-xs">
                    {detail.evidencePacketId ?? "—"}
                  </span>
                </p>
                <p className="text-muted-foreground">
                  Approval: {formatEnumLabel(detail.approvalStatus)}
                  {canLinkToApprovals({
                    approvalStatus: detail.approvalStatus,
                    topicStatus: detail.topicStatus
                  }) ? (
                    <>
                      {" "}
                      ·{" "}
                      <Link
                        href={buildApprovalsHref(detail.id, {
                          approvalStatus: detail.approvalStatus,
                          topicStatus: detail.topicStatus
                        })}
                        className="text-primary underline-offset-4 hover:underline"
                      >
                        Open Approvals
                      </Link>
                    </>
                  ) : null}
                </p>
                {detail.revisionNote ? (
                  <p className="text-muted-foreground">
                    Reviewer note:{" "}
                    <span className="text-foreground whitespace-pre-wrap">{detail.revisionNote}</span>
                  </p>
                ) : null}
              </section>

              {detail.warnings.length > 0 ? (
                <section className="space-y-2">
                  <h3 className="text-sm font-medium text-amber-600">Warnings</h3>
                  <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
                    {detail.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
          </>
        ) : (
          <p className="text-muted-foreground p-6 text-sm">Content not found.</p>
        )}
      </SheetContent>
    </Sheet>
  );
}
