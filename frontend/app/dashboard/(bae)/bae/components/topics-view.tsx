"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { GenerationJobStatus, TopicIntakeRow } from "@/lib/bae/types/dashboard.types";
import {
  baeContentService,
  type GenerationStatus,
} from "@/lib/bae/services/bae-content.service";
import { formatBaeDate, formatCategoryLabels } from "@/lib/bae/format";
import { formatJobProgressLabel, isActiveJobStatus, formatDraftButtonLabel, formatDraftGenerationError, formatGenerationStartingLabel, formatGenerationSuccessLabel, isWebinarTopicType } from "@/lib/bae/format-job-progress";
import { BaeStatusBadge } from "./bae-status-badge";
import { BAE_TABLE_CLASS, BaeTableCell } from "./bae-table";
import { BaeTablePagination, BAE_TABLE_PAGE_SIZE, paginateRows } from "./bae-table-pagination";
import {
  dismissDraftProgress,
  showDraftFailure,
  showDraftProgress,
  showDraftSuccess,
} from "@/lib/bae/draft-progress-toast";
import { TopicIntakeFormDialog } from "./topic-intake-form-dialog";
import { TopicDiscoveryDialog } from "./topic-discovery-dialog";
import { DashboardTableSkeleton } from "@/components/ui/dashboard-loading";

const LIVE_STATUSES = new Set(["PUBLISHED", "ANALYTICS_ACTIVE", "SCHEDULED", "APPROVED"]);
/** Topics blocked from delete — only after PAP publish (matches backend guard). */
const NON_DELETABLE_STATUSES = new Set(["PUBLISHED", "ANALYTICS_ACTIVE"]);

function mapPollStatusToRow(
  status: GenerationStatus,
  contentType?: string | null,
): Pick<
  TopicIntakeRow,
  "generationStatus" | "generationJobId" | "generationStepLabel" | "generationAttemptCount" | "generationQueueAhead"
> {
  let rowStatus: GenerationJobStatus = "IDLE";
  if (status.status === "PENDING" || status.status === "RUNNING") {
    rowStatus = status.status;
  } else if (status.status === "COMPLETED") {
    rowStatus = "COMPLETED";
  } else if (status.status === "BLOCKED") {
    rowStatus = "BLOCKED";
  } else if (status.status === "FAILED") {
    rowStatus = "FAILED";
  }

  return {
    generationStatus: rowStatus,
    generationJobId: status.jobId,
    generationStepLabel: formatJobProgressLabel(status, contentType),
    generationAttemptCount: status.attemptCount,
    generationQueueAhead: status.queueAhead,
  };
}

function isTopicGenerating(row: TopicIntakeRow, workingIds: Set<string>): boolean {
  return (
    workingIds.has(row.id) ||
    row.generationStatus === "RUNNING" ||
    row.generationStatus === "PENDING"
  );
}

function draftButtonLabel(row: TopicIntakeRow, isWorking: boolean): string {
  return formatDraftButtonLabel({
    isWorking,
    isRetry: row.generationStatus === "BLOCKED" || row.generationStatus === "FAILED",
    contentType: row.topicType === "WEBINAR" ? "WEBINAR" : "BLOG",
  });
}

function topicContentType(topic: TopicIntakeRow): "BLOG" | "WEBINAR" {
  return topic.topicType === "WEBINAR" ? "WEBINAR" : "BLOG";
}

export function TopicsView() {
  const router = useRouter();
  const [rows, setRows] = useState<TopicIntakeRow[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [discoveryOpen, setDiscoveryOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TopicIntakeRow | null>(null);
  const [workingIds, setWorkingIds] = useState<Set<string>>(() => new Set());
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const pollingTopicsRef = useRef(new Set<string>());

  const markTopicWorking = useCallback((topicId: string, working: boolean) => {
    setWorkingIds((prev) => {
      const next = new Set(prev);
      if (working) next.add(topicId);
      else next.delete(topicId);
      return next;
    });
  }, []);

  const applyJobUpdate = useCallback((topicId: string, status: GenerationStatus, contentType?: string | null) => {
    const patch = mapPollStatusToRow(status, contentType);
    setRows((prev) => prev.map((r) => (r.id === topicId ? { ...r, ...patch } : r)));
  }, []);

  const pollDraftJob = useCallback(
    async (topic: TopicIntakeRow, jobId: string, options?: { silentComplete?: boolean }) => {
      if (pollingTopicsRef.current.has(topic.id)) return;
      pollingTopicsRef.current.add(topic.id);
      markTopicWorking(topic.id, true);
      const contentType = topicContentType(topic);

      try {
        const finalStatus = await baeContentService.pollGenerationJob(jobId, {
          onUpdate: (status) => {
            applyJobUpdate(topic.id, status, contentType);
            showDraftProgress(topic.id, formatJobProgressLabel(status, contentType), topic.title);
          },
        });

        const queueHref = finalStatus.contentAssetId
          ? `/dashboard/bae/content-queue?highlight=${encodeURIComponent(finalStatus.contentAssetId)}`
          : "/dashboard/bae/content-queue";

        dismissDraftProgress(topic.id);
        if (!options?.silentComplete) {
          showDraftSuccess(topic.id, `"${topic.title}" — ${formatGenerationSuccessLabel(contentType)}`, {
            label: "Open queue",
            onClick: () => router.push(queueHref),
          });
        }
        void baeContentService.listTopics().then(setRows).catch(() => undefined);
      } catch (err) {
        dismissDraftProgress(topic.id);
        setRows((prev) =>
          prev.map((r) =>
            r.id === topic.id
              ? {
                  ...r,
                  generationStatus: "BLOCKED",
                  generationStepLabel: undefined,
                }
              : r
          )
        );
        toast.error(
          `"${topic.title}" — ${formatDraftGenerationError(err instanceof Error ? err.message : "Could not create content", contentType)}`,
          { duration: 12000 }
        );
        showDraftFailure(topic.id, err, { topicTitle: topic.title, contentType });
        void baeContentService.listTopics().then(setRows).catch(() => undefined);
      } finally {
        pollingTopicsRef.current.delete(topic.id);
        markTopicWorking(topic.id, false);
      }
    },
    [applyJobUpdate, markTopicWorking, router]
  );

  const resumeActiveJobs = useCallback(
    (topicRows: TopicIntakeRow[]) => {
      for (const row of topicRows) {
        if (
          row.generationJobId &&
          (row.generationStatus === "PENDING" || row.generationStatus === "RUNNING")
        ) {
          void pollDraftJob(row, row.generationJobId, { silentComplete: true });
        }
      }
    },
    [pollDraftJob]
  );

  const loadTopics = useCallback(() => {
    setLoading(true);
    baeContentService
      .listTopics()
      .then((topicRows) => {
        setRows(topicRows);
        setWorkingIds(
          new Set(
            topicRows
              .filter((r) => r.generationStatus === "PENDING" || r.generationStatus === "RUNNING")
              .map((r) => r.id),
          ),
        );
        resumeActiveJobs(topicRows);
      })
      .catch(() => {
        import("@/lib/bae/services/bae-dashboard.service").then((m) =>
          m.baeDashboardService.getTopics().then(setRows)
        );
      })
      .finally(() => setLoading(false));
  }, [resumeActiveJobs]);

  useEffect(() => {
    loadTopics();
  }, [loadTopics]);

  const filtered = rows.filter((row) =>
    [row.title, row.sourceName, row.categoryLabel ?? "", row.campaignName ?? ""]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase())
  );
  const pageRows = paginateRows(filtered, page);
  const activeGeneratingRows = rows.filter(
    (row) =>
      workingIds.has(row.id) ||
      row.generationStatus === "RUNNING" ||
      row.generationStatus === "PENDING",
  );
  const activeWebinarCount = activeGeneratingRows.filter((row) => isWebinarTopicType(row.topicType)).length;
  const activeDraftCount = activeGeneratingRows.filter((row) => !isWebinarTopicType(row.topicType)).length;

  useEffect(() => {
    setPage(0);
  }, [search]);

  async function confirmDelete() {
    if (!deleteTarget) return;
    if (NON_DELETABLE_STATUSES.has(deleteTarget.status)) {
      toast.error("Cannot delete a topic published to PAP");
      setDeleteTarget(null);
      return;
    }

    setDeletingId(deleteTarget.id);
    try {
      await baeContentService.deleteTopic(deleteTarget.id);
      toast.success("Topic deleted");
      setDeleteTarget(null);
      loadTopics();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete topic");
    } finally {
      setDeletingId(null);
    }
  }

  async function startDraftJob(topic: TopicIntakeRow) {
    if (isTopicGenerating(topic, workingIds)) return;
    if (LIVE_STATUSES.has(topic.status)) {
      toast.message("This topic already has live content — open Content to regenerate");
      return;
    }
    if (topic.hasDraft) {
      const href = topic.contentAssetId
        ? `/dashboard/bae/content-queue?highlight=${encodeURIComponent(topic.contentAssetId)}`
        : "/dashboard/bae/content-queue";
      const readyLabel = isWebinarTopicType(topic.topicType) ? "webinar" : "draft";
      toast.message(`"${topic.title}" already has a ${readyLabel} — open Content to view or regenerate`);
      router.push(href);
      return;
    }

    const contentType = topicContentType(topic);
    const isRetry =
      topic.generationStatus === "BLOCKED" || topic.generationStatus === "FAILED";
    markTopicWorking(topic.id, true);
    setRows((prev) =>
      prev.map((r) =>
        r.id === topic.id
          ? {
              ...r,
              generationStatus: "PENDING",
              generationStepLabel: formatGenerationStartingLabel(contentType),
            }
          : r
      )
    );
    showDraftProgress(topic.id, formatGenerationStartingLabel(contentType), topic.title);

    try {
      const { jobId } = isRetry
        ? await baeContentService.retryGeneration(topic.id, {
            contentType,
            refetchSources: true,
            regenerate: false
          })
        : await baeContentService.generateDraft(topic.id, {
            contentType,
            refetchSources: true,
            regenerate: false
          });

      setRows((prev) =>
        prev.map((r) =>
          r.id === topic.id ? { ...r, generationJobId: jobId, generationStatus: "PENDING" } : r
        )
      );

      await pollDraftJob(topic, jobId);
    } catch (err) {
      markTopicWorking(topic.id, false);
      setRows((prev) =>
        prev.map((r) =>
          r.id === topic.id
            ? { ...r, generationStatus: "BLOCKED", generationStepLabel: undefined }
            : r
        )
      );
      dismissDraftProgress(topic.id);
      showDraftFailure(topic.id, err, { topicTitle: topic.title, contentType });
    }
  }

  function handleCreateDraft(topic: TopicIntakeRow) {
    void startDraftJob(topic);
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 space-y-0">
          <div className="space-y-1">
            <CardTitle className="text-base">Topic pipeline</CardTitle>
            <CardDescription>
              1) Add topic → 2) <strong>Create draft</strong> or <strong>Create webinar</strong> (agents assemble work
              packet) → 3) Open in{" "}
              <Link href="/dashboard/bae/content-queue" className="text-primary underline-offset-4 hover:underline">
                Content
              </Link>{" "}
              → 4) CPA approves in{" "}
              <Link href="/dashboard/bae/approvals" className="text-primary underline-offset-4 hover:underline">
                Approvals
              </Link>
              {activeWebinarCount > 0 || activeDraftCount > 0 ? (
                <span className="text-foreground mt-1 block text-xs font-medium">
                  {activeWebinarCount > 0
                    ? `${activeWebinarCount} webinar${activeWebinarCount === 1 ? "" : "s"} generating`
                    : null}
                  {activeWebinarCount > 0 && activeDraftCount > 0 ? " · " : null}
                  {activeDraftCount > 0
                    ? `${activeDraftCount} draft${activeDraftCount === 1 ? "" : "s"} generating`
                    : null}
                </span>
              ) : null}
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setDiscoveryOpen(true)}>
              <Sparkles className="size-4" />
              Search latest topics
            </Button>
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="size-4" />
              New topic
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              placeholder="Search topics..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          {loading ? (
            <DashboardTableSkeleton rows={6} columns={7} showFilterBar={false} />
          ) : (
          <>
          <Table className={BAE_TABLE_CLASS}>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[22%]">Topic</TableHead>
                <TableHead className="w-[14%]">Category</TableHead>
                <TableHead className="w-[8rem]">Status</TableHead>
                <TableHead className="w-24">Evidence</TableHead>
                <TableHead className="w-[18%]">Sources</TableHead>
                <TableHead className="w-28">Created</TableHead>
                <TableHead className="w-52 text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((row) => {
                const isWorking = isTopicGenerating(row, workingIds);
                const isLive = LIVE_STATUSES.has(row.status);
                const hasDraft = Boolean(row.hasDraft);
                const showInQueue = isLive || (hasDraft && !isWorking);
                const queueHref = row.contentAssetId
                  ? `/dashboard/bae/content-queue?highlight=${encodeURIComponent(row.contentAssetId)}`
                  : "/dashboard/bae/content-queue";
                const categoryLabel =
                  row.categoryLabel ?? formatCategoryLabels(row.topicCategories ?? []);

                return (
                  <TableRow key={row.id}>
                    <BaeTableCell truncate className="font-medium">
                      <span className="truncate">{row.title}</span>
                    </BaeTableCell>
                    <BaeTableCell truncate className="text-muted-foreground text-sm">
                      {categoryLabel}
                    </BaeTableCell>
                    <BaeTableCell className="whitespace-nowrap">
                      <BaeStatusBadge
                        status={
                          isWorking
                            ? row.generationStepLabel ?? "Generating…"
                            : row.dashboardStatus
                        }
                      />
                    </BaeTableCell>
                    <BaeTableCell className="whitespace-nowrap">
                      <Badge variant={row.hasEvidence ? "outline" : "secondary"} className="text-xs">
                        {row.hasEvidence ? "Ready" : "Needs fetch"}
                      </Badge>
                    </BaeTableCell>
                    <BaeTableCell truncate className="text-muted-foreground text-sm">
                      {row.sourceName}
                    </BaeTableCell>
                    <BaeTableCell className="text-muted-foreground whitespace-nowrap text-sm">
                      {formatBaeDate(row.createdAt)}
                    </BaeTableCell>
                    <BaeTableCell className="text-right">
                      <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center justify-end gap-1">
                          {!NON_DELETABLE_STATUSES.has(row.status) ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              disabled={Boolean(deletingId) || isWorking}
                              onClick={() => setDeleteTarget(row)}
                              title="Delete topic"
                            >
                              {deletingId === row.id ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="size-3.5" />
                              )}
                            </Button>
                          ) : null}
                          {showInQueue ? (
                            <Button variant="ghost" size="sm" className="w-[12.25rem] shrink-0" asChild>
                              <Link href={queueHref}>View in queue</Link>
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              disabled={isWorking}
                              onClick={() => handleCreateDraft(row)}
                              className="w-[12.25rem] shrink-0 px-3"
                            >
                              <span className="inline-flex w-full items-center justify-center gap-1.5">
                                {isWorking ? (
                                  <Loader2 className="size-4 shrink-0 animate-spin" />
                                ) : (
                                  <Sparkles className="size-4 shrink-0" />
                                )}
                                <span className="whitespace-nowrap">
                                  {draftButtonLabel(row, isWorking)}
                                </span>
                              </span>
                            </Button>
                          )}
                        </div>
                      </div>
                    </BaeTableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {filtered.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              No topics yet — click <strong>New topic</strong> to start.
            </p>
          ) : (
            <BaeTablePagination
              page={page}
              pageSize={BAE_TABLE_PAGE_SIZE}
              total={filtered.length}
              onPageChange={setPage}
            />
          )}
          </>
          )}
        </CardContent>
      </Card>

      <TopicIntakeFormDialog open={formOpen} onOpenChange={setFormOpen} onCreated={loadTopics} />
      <TopicDiscoveryDialog
        open={discoveryOpen}
        onOpenChange={setDiscoveryOpen}
        onTopicAdded={loadTopics}
      />

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deletingId) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this topic?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="text-foreground font-medium">{deleteTarget?.title}</span> and any
              associated drafts, evidence, and generation jobs will be permanently removed. This
              cannot be undone. Topics published to PAP cannot be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(deletingId)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={Boolean(deletingId)}
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
            >
              {deletingId ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete topic"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
