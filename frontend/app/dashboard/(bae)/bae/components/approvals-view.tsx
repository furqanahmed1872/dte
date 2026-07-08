"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2Icon } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import type {
  ApprovalCenterRow,
  ApprovalRejectReason,
  PlatformPackRow
} from "@/lib/bae/types/dashboard.types";
import { ApprovalStatus } from "@/lib/bae/types/enums";
import { baeApprovalService } from "@/lib/bae/services/bae-approval.service";
import { baePlatformPackService } from "@/lib/bae/services/bae-platform-pack.service";
import { resolveApprovalsTab } from "@/lib/bae/approval-navigation";
import { useAuth } from "@/hooks/useAuth";
import {
  ApprovalFilterBar,
  defaultApprovalFilters,
  filterApprovalRows,
  type ApprovalFilters
} from "./approval-center/approval-filter-bar";
import { ApprovalBulkBar } from "./approval-center/approval-bulk-bar";
import {
  ApprovalIssuesDrawer,
  ApprovalIssuesPill
} from "./approval-center/approval-issues-drawer";
import { ApprovalListRow } from "./approval-center/approval-list-row";
import { ApprovalDetailSheet } from "./approval-center/approval-detail-sheet";
import { BaeEmptyState } from "./ux/bae-empty-state";
import { DashboardListSkeleton } from "@/components/ui/dashboard-loading";
import {
  BaeTablePagination,
  BAE_TABLE_PAGE_SIZE,
  paginateRows
} from "./bae-table-pagination";

function packForRow(packs: PlatformPackRow[], row: ApprovalCenterRow): PlatformPackRow | null {
  return (
    packs.find((p) => p.contentId === row.id && p.platform === row.platform) ??
    packs.find((p) => p.contentId === row.id) ??
    null
  );
}

function isScheduledRow(packs: PlatformPackRow[], row: ApprovalCenterRow): boolean {
  const pack = packForRow(packs, row);
  if (!pack) return false;
  return (
    pack.scheduleStatus === "SCHEDULED" ||
    pack.scheduleStatus === "RESCHEDULED" ||
    pack.publishStatus === "SCHEDULED"
  );
}

export function ApprovalsView() {
  const { user } = useAuth();
  const actorName = user?.name ?? "Marcus Thompson";
  const searchParams = useSearchParams();
  const urlFilter = searchParams.get("filter");
  const urlStatus = searchParams.get("status");
  const highlightId = searchParams.get("highlight");

  const [rows, setRows] = React.useState<ApprovalCenterRow[]>([]);
  const [packs, setPacks] = React.useState<PlatformPackRow[]>([]);
  const [filters, setFilters] = React.useState<ApprovalFilters>(defaultApprovalFilters);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [activeRowId, setActiveRowId] = React.useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [issuesOpen, setIssuesOpen] = React.useState(false);
  const [issuesDismissed, setIssuesDismissed] = React.useState(false);
  const [bulkApproveOpen, setBulkApproveOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [page, setPage] = React.useState(0);

  const loadRows = React.useCallback(async () => {
    setLoading(true);
    try {
      const [approvalData, packData] = await Promise.all([
        baeApprovalService.listApprovals(),
        baePlatformPackService.listPacks().catch(() => [] as PlatformPackRow[])
      ]);
      setRows(approvalData);
      setPacks(packData);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadRows();
  }, [loadRows]);

  React.useEffect(() => {
    if (urlFilter === "scheduled") {
      setFilters((prev) => ({ ...prev, status: "APPROVED" }));
      return;
    }
    const allowed = ["PENDING", "APPROVED", "REVISION_REQUIRED", "all"] as const;
    if (urlStatus && (allowed as readonly string[]).includes(urlStatus)) {
      setFilters((prev) => ({ ...prev, status: urlStatus }));
    }
  }, [urlFilter, urlStatus]);

  React.useEffect(() => {
    if (!highlightId || rows.length === 0) return;
    const match = rows.find((r) => r.id === highlightId);
    if (match) {
      setFilters((prev) => ({
        ...prev,
        status: resolveApprovalsTab({ approvalStatus: match.approvalStatus })
      }));
      setActiveRowId(match.id);
      setSheetOpen(true);
    }
  }, [highlightId, rows]);

  const filteredRows = React.useMemo(() => {
    let result = filterApprovalRows(rows, filters);
    if (urlFilter === "scheduled") {
      result = result.filter((row) => isScheduledRow(packs, row));
    }
    return [...result].sort((a, b) => {
      const aTime = a.submittedAt ? new Date(a.submittedAt).getTime() : 0;
      const bTime = b.submittedAt ? new Date(b.submittedAt).getTime() : 0;
      return bTime - aTime;
    });
  }, [rows, filters, packs, urlFilter]);

  const pageRows = paginateRows(filteredRows, page);

  React.useEffect(() => {
    setPage(0);
  }, [filters, urlFilter, filters.search]);

  const activeRow = activeRowId ? rows.find((r) => r.id === activeRowId) ?? null : null;
  const activePack = activeRow ? packForRow(packs, activeRow) : null;

  const openIssues = baeApprovalService.collectOpenIssues(rows);
  const showIssuesPill = !issuesDismissed && openIssues.length > 0;

  const filterCounts = React.useMemo(
    () => ({
      waiting: rows.filter((r) => r.approvalStatus === ApprovalStatus.PENDING).length,
      approved: rows.filter((r) => r.approvalStatus === ApprovalStatus.APPROVED).length,
      sentBack: rows.filter((r) => r.approvalStatus === ApprovalStatus.REVISION_REQUIRED).length,
      all: rows.length
    }),
    [rows]
  );

  const pendingSelectable = filteredRows.filter((r) => r.approvalStatus === ApprovalStatus.PENDING);
  const selectedCount = [...selectedIds].filter((id) =>
    pendingSelectable.some((r) => r.id === id)
  ).length;

  async function handleAction(
    id: string,
    action:
      | "approve"
      | "revision"
      | "hold"
      | "reject"
      | "escalate"
      | "release"
      | "acknowledge_voice",
    payload?: { revisionNote?: string; rejectReason?: ApprovalRejectReason; rejectDetail?: string }
  ) {
    const updated = await baeApprovalService.performAction(
      id,
      {
        action,
        revisionNote: payload?.revisionNote,
        rejectReason: payload?.rejectReason,
        rejectDetail: payload?.rejectDetail
      },
      actorName
    );

    setRows((prev) => prev.map((r) => (r.id === id ? updated : r)));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });

    if (action === "approve") {
      const packData = await baePlatformPackService.listPacks().catch(() => [] as PlatformPackRow[]);
      setPacks(packData);
    }
  }

  async function handleSchedule(id: string, scheduledAt: string) {
    const intent = await baeApprovalService.releaseScheduleIntent(id);
    await baePlatformPackService.schedulePack(intent.platformPackId, { scheduledAt });
    const updated = await baeApprovalService.refreshApprovalRow(id);
    setRows((prev) => prev.map((r) => (r.id === id ? updated : r)));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    const packData = await baePlatformPackService.listPacks().catch(() => [] as PlatformPackRow[]);
    setPacks(packData);
  }

  async function handlePublish(id: string) {
    const result = await baeApprovalService.releasePublish(id);
    const updated = await baeApprovalService.refreshApprovalRow(id);
    setRows((prev) => prev.map((r) => (r.id === id ? updated : r)));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    const packData = await baePlatformPackService.listPacks().catch(() => [] as PlatformPackRow[]);
    setPacks(packData);
    if (result.platformPostUrl) {
      toast.success("Published on the website!", {
        action: {
          label: "Open",
          onClick: () => window.open(result.platformPostUrl!, "_blank", "noopener,noreferrer")
        }
      });
    } else {
      toast.success("Published on the website!");
    }
  }

  async function handleBulkApprove() {
    const ids = [...selectedIds].filter((id) => pendingSelectable.some((r) => r.id === id));
    let published = 0;
    for (const id of ids) {
      try {
        await baeApprovalService.releasePublish(id);
        published += 1;
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : `Could not publish item ${id}. Try individually.`
        );
      }
    }
    const [approvalData, packData] = await Promise.all([
      baeApprovalService.listApprovals(),
      baePlatformPackService.listPacks().catch(() => [] as PlatformPackRow[])
    ]);
    setRows(approvalData);
    setPacks(packData);
    setSelectedIds(new Set());
    setBulkApproveOpen(false);
    if (published > 0) {
      toast.success(`Published ${published} article${published === 1 ? "" : "s"} on the website.`);
    }
  }

  function openRow(row: ApprovalCenterRow) {
    setActiveRowId(row.id);
    setSheetOpen(true);
  }

  function scrollToItem(itemId: string) {
    const row = rows.find((r) => r.id === itemId);
    if (row) openRow(row);
  }

  return (
    <>
      <ApprovalFilterBar filters={filters} onChange={setFilters} counts={filterCounts} />

      <div className="mt-4 space-y-1.5 pb-24">
        {loading ? (
          <DashboardListSkeleton rows={4} />
        ) : filteredRows.length === 0 ? (
          <BaeEmptyState
            icon={CheckCircle2Icon}
            title="Nothing waiting for you"
            description={
              filters.status === "PENDING"
                ? "No articles need your review right now. Check back later or look at approved items."
                : "No articles match this filter. Try a different tab or clear your search."
            }
            actionLabel="Go to Content"
            actionHref="/dashboard/bae/content-queue"
          />
        ) : (
          pageRows.map((row) => (
              <ApprovalListRow
                key={row.id}
                row={row}
                selected={selectedIds.has(row.id)}
                active={activeRowId === row.id && sheetOpen}
                showCheckbox
                onSelectChange={(checked) => {
                  setSelectedIds((prev) => {
                    const next = new Set(prev);
                    if (checked) next.add(row.id);
                    else next.delete(row.id);
                    return next;
                  });
                }}
                onClick={() => openRow(row)}
              />
            ))
        )}
        {!loading && filteredRows.length > 0 ? (
          <BaeTablePagination
            page={page}
            pageSize={BAE_TABLE_PAGE_SIZE}
            total={filteredRows.length}
            onPageChange={setPage}
          />
        ) : null}
      </div>

      <ApprovalDetailSheet
        open={sheetOpen && Boolean(activeRow)}
        onOpenChange={(open) => {
          setSheetOpen(open);
          if (!open) setActiveRowId(null);
        }}
        row={activeRow}
        selected={activeRow ? selectedIds.has(activeRow.id) : false}
        pack={activePack}
        onSelectChange={(checked) => {
          if (!activeRow) return;
          setSelectedIds((prev) => {
            const next = new Set(prev);
            if (checked) next.add(activeRow.id);
            else next.delete(activeRow.id);
            return next;
          });
        }}
        onAction={handleAction}
        onPublish={handlePublish}
        onSchedule={handleSchedule}
        onRowUpdated={(updated) =>
          setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
        }
        onPackSaved={loadRows}
      />

      <ApprovalBulkBar
        count={selectedCount}
        onApproveAll={() => setBulkApproveOpen(true)}
        onClear={() => setSelectedIds(new Set())}
      />

      {showIssuesPill && (
        <ApprovalIssuesPill
          count={openIssues.length}
          onClick={() => setIssuesOpen(true)}
          onDismiss={() => setIssuesDismissed(true)}
        />
      )}

      <ApprovalIssuesDrawer
        open={issuesOpen}
        onOpenChange={setIssuesOpen}
        issues={openIssues}
        onGoToItem={scrollToItem}
      />

      <AlertDialog open={bulkApproveOpen} onOpenChange={setBulkApproveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Publish {selectedCount} articles?</AlertDialogTitle>
            <AlertDialogDescription>
              Each one will be approved under your name and published on the website immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-[#0F6E56] hover:bg-[#0d5c48]"
              onClick={() => void handleBulkApprove()}>
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
