"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FileTextIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ContentDetail, ContentQueueRow } from "@/lib/bae/types/dashboard.types";
import { baeContentService } from "@/lib/bae/services/bae-content.service";
import { formatBaeDateTime, formatEnumLabel } from "@/lib/bae/format";
import { buildApprovalsHref, canLinkToApprovals } from "@/lib/bae/approval-navigation";
import { BaeStatusBadge } from "./bae-status-badge";
import { BAE_TABLE_CLASS, BaeTableCell } from "./bae-table";
import { BaeTablePagination, BAE_TABLE_PAGE_SIZE, paginateRows } from "./bae-table-pagination";
import { ContentDetailSheet } from "./content-detail-sheet";
import { dismissDraftProgress, showDraftFailure, showDraftProgress } from "@/lib/bae/draft-progress-toast";
import {
  formatDraftGenerationError,
  formatGenerationStartingLabel,
  formatJobProgressLabel,
  formatRegenerateButtonLabel,
  isActiveJobStatus,
  isWebinarContentType,
} from "@/lib/bae/format-job-progress";
import { cn } from "@/lib/utils";
import { DashboardTableSkeleton } from "@/components/ui/dashboard-loading";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BaeEmptyState } from "./ux/bae-empty-state";

type ContentTypeFilter = "all" | "blog" | "webinar";

function matchesTypeFilter(row: ContentQueueRow, filter: ContentTypeFilter): boolean {
  if (filter === "all") return true;
  if (filter === "webinar") return isWebinarContentType(row.contentType);
  return !isWebinarContentType(row.contentType);
}

export function ContentQueueView() {
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("highlight");
  const [rows, setRows] = useState<ContentQueueRow[]>([]);
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ContentDetail | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [rollingBack, setRollingBack] = useState(false);
  const [sectionRegenerating, setSectionRegenerating] = useState(false);
  const [sectionRegenError, setSectionRegenError] = useState<string | null>(null);
  const [imagesGenerating, setImagesGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<ContentTypeFilter>("all");

  const filteredRows = useMemo(
    () => rows.filter((row) => matchesTypeFilter(row, typeFilter)),
    [rows, typeFilter]
  );

  const loadQueue = useCallback(() => {
    setLoading(true);
    baeContentService
      .listQueue()
      .then(setRows)
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, []);

  const openDetail = useCallback(async (id: string) => {
    setSelectedId(id);
    setSheetOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const data = await baeContentService.getContentDetail(id);
      setDetail(data);
    } catch {
      toast.error("Could not load content detail");
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    if (!highlightId || rows.length === 0) return;
    const match = rows.find((row) => row.id === highlightId);
    if (match) {
      void openDetail(match.id);
    }
  }, [highlightId, rows, openDetail]);

  useEffect(() => {
    const topicId = detail?.topicId;
    const contentAssetId = detail?.id;
    const topicTitle = detail?.topicTitle;

    if (!sheetOpen || !topicId || !contentAssetId) {
      setImagesGenerating(false);
      return;
    }

    let cancelled = false;

    const refreshWhileGenerating = async () => {
      try {
        const status = await baeContentService.getGenerationStatus(topicId);
        if (cancelled) return;

        const active = isActiveJobStatus(status.status);
        setImagesGenerating(active);

        if (!active) return;

        showDraftProgress(
          topicId,
          formatJobProgressLabel(status, detail?.contentType),
          topicTitle,
        );
        const data = await baeContentService.getContentDetail(contentAssetId);
        if (!cancelled) setDetail(data);
      } catch {
        if (!cancelled) setImagesGenerating(false);
      }
    };

    void refreshWhileGenerating();
    const intervalId = window.setInterval(() => {
      void refreshWhileGenerating();
    }, 4000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [sheetOpen, detail?.topicId, detail?.id, detail?.topicTitle, detail?.contentType]);

  useEffect(() => {
    if (!imagesGenerating && detail?.topicId) {
      dismissDraftProgress(detail.topicId);
    }
  }, [imagesGenerating, detail?.topicId]);

  const pageRows = paginateRows(filteredRows, page);

  useEffect(() => {
    setPage(0);
  }, [filteredRows.length, typeFilter]);

  async function handleRollback(targetVersion: number) {
    if (!detail?.id) return;
    setRollingBack(true);
    try {
      const result = await baeContentService.rollbackVersion(detail.id, targetVersion);
      toast.success(`Switched to v${result.versionNumber}`);
      loadQueue();
      const data = await baeContentService.getContentDetail(detail.id);
      setDetail(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Rollback failed");
    } finally {
      setRollingBack(false);
    }
  }

  async function handleRegenerateSection(selectedText: string, instruction?: string) {
    if (!detail?.id) return;
    setSectionRegenError(null);
    setSectionRegenerating(true);
    try {
      const result = await baeContentService.regenerateSection(detail.id, {
        selectedText,
        instruction
      });
      toast.success("Section updated", { duration: 4000 });
      if (result.warnings?.length) {
        toast.message(result.warnings.join(" · "), { duration: 6000 });
      }
      loadQueue();
      const data = await baeContentService.getContentDetail(detail.id);
      setDetail(data);
    } catch (err) {
      const message = formatDraftGenerationError(
        err instanceof Error ? err.message : "Section regeneration failed",
        detail?.contentType,
      );
      setSectionRegenError(message);
      toast.error(message, { duration: 12000 });
    } finally {
      setSectionRegenerating(false);
    }
  }

  async function handleRegenerate() {
    if (!detail?.topicId || !detail.id) return;
    if (regenerating) return;

    const topicId = detail.topicId;
    const contentAssetId = detail.id;
    const topicTitle = detail.topicTitle;
    const priorVersion = detail.versionNumber ?? 0;

    const contentType = detail.contentType === "WEBINAR" ? "WEBINAR" : "BLOG";

    setRegenerating(true);
    showDraftProgress(topicId, formatGenerationStartingLabel(contentType), topicTitle);

    try {
      const { jobId } = await baeContentService.generateDraft(topicId, {
        contentType,
        regenerate: true,
        refetchSources: true,
        contentAssetId,
      });

      await baeContentService.pollGenerationJob(jobId, {
        onUpdate: (status) => {
          showDraftProgress(topicId, formatJobProgressLabel(status, contentType), topicTitle);
        },
      });

      dismissDraftProgress(topicId);
      loadQueue();
      const data = await baeContentService.getContentDetail(contentAssetId);
      setDetail(data);
      toast.success(
        isWebinarContentType(contentType)
          ? `Webinar updated (v${data.versionNumber ?? priorVersion + 1})`
          : `Draft updated (v${data.versionNumber ?? priorVersion + 1})`,
      );
    } catch (err) {
      dismissDraftProgress(topicId);
      toast.error(
        formatDraftGenerationError(
          err instanceof Error ? err.message : "Regeneration failed",
          contentType,
        ),
        { duration: 12000 },
      );
    } finally {
      setRegenerating(false);
    }
  }

  return (
    <>
      <Tabs
        value={typeFilter}
        onValueChange={(v) => setTypeFilter(v as ContentTypeFilter)}
        className="mb-4">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="blog">Blog</TabsTrigger>
          <TabsTrigger value="webinar">Webinar</TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <DashboardTableSkeleton rows={6} columns={6} showFilterBar={false} />
      ) : filteredRows.length === 0 ? (
        <BaeEmptyState
          icon={FileTextIcon}
            title="No content yet"
            description="Create a topic and start writing — it will show up here while in progress."
            actionLabel="Go to Topics"
          actionHref="/dashboard/bae/topics"
        />
      ) : (
      <Card>
        <CardContent className="pt-6">
          <Table className={BAE_TABLE_CLASS}>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[40%]">Content</TableHead>
                <TableHead className="w-24">Type</TableHead>
                <TableHead className="w-36">Status</TableHead>
                <TableHead className="w-32">Approval</TableHead>
                <TableHead className="w-24">Risk</TableHead>
                <TableHead className="w-40">Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((row) => (
                <TableRow
                  key={row.id}
                  className={cn(
                    "cursor-pointer transition-colors hover:bg-muted/50",
                    selectedId === row.id && sheetOpen && "bg-muted/40",
                    highlightId === row.id && "ring-2 ring-[#BA7517] ring-offset-2"
                  )}
                  onClick={() => openDetail(row.id)}
                >
                  <BaeTableCell truncate className="font-medium">
                    {row.title}
                  </BaeTableCell>
                  <BaeTableCell className="whitespace-nowrap text-sm">
                    {formatEnumLabel(row.contentType)}
                  </BaeTableCell>
                  <BaeTableCell className="whitespace-nowrap">
                    <BaeStatusBadge status={row.dashboardStatus} />
                  </BaeTableCell>
                  <BaeTableCell className="whitespace-nowrap">
                    {canLinkToApprovals({
                      approvalStatus: row.approvalStatus,
                      topicStatus: row.topicStatus
                    }) ? (
                      <Link
                        href={buildApprovalsHref(row.id, {
                          approvalStatus: row.approvalStatus,
                          topicStatus: row.topicStatus
                        })}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-block">
                        <Badge variant="outline" className="hover:bg-muted">
                          {formatEnumLabel(row.approvalStatus)}
                        </Badge>
                      </Link>
                    ) : (
                      <Badge variant="outline">{formatEnumLabel(row.approvalStatus)}</Badge>
                    )}
                  </BaeTableCell>
                  <BaeTableCell className="whitespace-nowrap text-sm">{row.riskLevel}</BaeTableCell>
                  <BaeTableCell className="text-muted-foreground whitespace-nowrap text-sm">
                    {formatBaeDateTime(row.updatedAt)}
                  </BaeTableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
            <BaeTablePagination
              page={page}
              pageSize={BAE_TABLE_PAGE_SIZE}
              total={filteredRows.length}
              onPageChange={setPage}
            />
        </CardContent>
      </Card>
      )}

      <ContentDetailSheet
        open={sheetOpen}
        onOpenChange={(open) => {
          setSheetOpen(open);
          if (!open) setSectionRegenError(null);
        }}
        detail={detail}
        loading={detailLoading}
        regenerating={regenerating}
        imagesGenerating={imagesGenerating}
        rollingBack={rollingBack}
        sectionRegenerating={sectionRegenerating}
        sectionRegenError={sectionRegenError}
        onClearSectionRegenError={() => setSectionRegenError(null)}
        onRegenerate={detail?.topicId ? handleRegenerate : undefined}
        onRollback={detail?.id ? handleRollback : undefined}
        onRegenerateSection={detail?.id ? handleRegenerateSection : undefined}
      />
    </>
  );
}
