"use client";

import * as React from "react";
import { BookOpen, ExternalLink, ShieldCheck } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import type { ApprovalCenterRow, ApprovalRejectReason, PlatformPackRow } from "@/lib/bae/types/dashboard.types";
import { ApprovalStatus } from "@/lib/bae/types/enums";
import { approvalDetailSubtitle } from "@/lib/bae/approval-copy";
import { formatBaeDateTime } from "@/lib/bae/format";
import { ApprovalActionsSection } from "./approval-actions-section";
import { ApprovalDraftViewer } from "./approval-draft-viewer";
import { ApprovalReviewChecks } from "./approval-review-checks";
import { ApprovalStatusBadge } from "./approval-status-badge";
import { PlatformPackSchedulePanel } from "../platform-pack-schedule-panel";

type ApprovalDetailPanelProps = {
  row: ApprovalCenterRow;
  selected: boolean;
  pack: PlatformPackRow | null;
  onSelectChange: (checked: boolean) => void;
  onAction: (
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
  ) => Promise<void>;
  onPublish: (id: string) => Promise<void>;
  onSchedule: (id: string, scheduledAt: string) => Promise<void>;
  onRowUpdated: (row: ApprovalCenterRow) => void;
  onPackSaved: () => Promise<void>;
};

export function ApprovalDetailPanel({
  row,
  pack,
  onAction,
  onPublish,
  onSchedule,
  onRowUpdated,
  onPackSaved,
}: ApprovalDetailPanelProps) {
  const [auditOpen, setAuditOpen] = React.useState(false);
  const [voiceLoading, setVoiceLoading] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<"read" | "check">("read");

  const isApproved = row.approvalStatus === ApprovalStatus.APPROVED;
  const isPending = row.approvalStatus === ApprovalStatus.PENDING;
  const isLive = pack?.publishStatus === "PUBLISHED" || Boolean(pack?.platformUrl);
  const isScheduled =
    !isLive &&
    Boolean(pack?.scheduledAt) &&
    (pack?.scheduleStatus === "SCHEDULED" ||
      pack?.scheduleStatus === "RESCHEDULED" ||
      pack?.publishStatus === "SCHEDULED");
  const showActionFooter =
    isPending ||
    row.approvalStatus === ApprovalStatus.REVISION_REQUIRED ||
    row.approvalStatus === ApprovalStatus.HOLD ||
    row.approvalStatus === ApprovalStatus.ESCALATED ||
    row.approvalStatus === ApprovalStatus.REJECTED ||
    row.isLocked;

  React.useEffect(() => {
    setActiveTab("read");
  }, [row.id]);

  async function handleAcknowledgeVoice() {
    setVoiceLoading(true);
    try {
      await onAction(row.id, "acknowledge_voice");
    } finally {
      setVoiceLoading(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#FAFAF8]">
      <div className="shrink-0 border-b bg-white px-5 py-4 pr-12">
        <ApprovalStatusBadge status={row.approvalStatus} />
        <h2 className="mt-2 text-lg leading-snug font-semibold">{row.contentTitle}</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          {approvalDetailSubtitle(row.platform, row.submittedAt, row.versionNumber)}
        </p>
        {row.modifiedAfterApproval ? (
          <p className="mt-3 rounded-lg border border-amber-200 bg-[#FFF8E1] px-3 py-2 text-sm text-[#854F0B]">
            This was changed after you approved it. Please review again.
          </p>
        ) : null}
        {isPending ? (
          <p className="text-muted-foreground mt-3 text-sm">
            <strong>Publish now</strong> goes live immediately. <strong>Schedule for later</strong>{" "}
            approves it and publishes automatically at the time you pick.
          </p>
        ) : null}
        {isApproved && isLive && pack?.platformUrl ? (
          <div className="mt-3 rounded-lg border border-[#9FE1CB] bg-[#E1F5EE] px-3 py-2.5 text-sm">
            <p className="font-medium text-[#0F6E56]">Live on the website</p>
            {pack.publishedAt ? (
              <p className="text-muted-foreground mt-0.5 text-xs">
                Published {formatBaeDateTime(pack.publishedAt)}
              </p>
            ) : null}
            <a
              href={pack.platformUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-[#0F6E56] underline">
              Open live page
              <ExternalLink className="size-3.5" />
            </a>
          </div>
        ) : null}
        {isApproved && isScheduled && pack?.scheduledAt ? (
          <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2.5 text-sm text-blue-900">
            <p className="font-medium">Scheduled for the website</p>
            <p className="mt-0.5 text-sm">
              Goes live {formatBaeDateTime(pack.scheduledAt)} — no action needed until then.
            </p>
          </div>
        ) : null}
        {isApproved && !isLive && !isScheduled ? (
          <p className="text-muted-foreground mt-3 text-sm">Approved — publishing to the website.</p>
        ) : null}
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "read" | "check")}
        className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <TabsList className="mx-4 mt-4 grid h-11 w-auto shrink-0 grid-cols-2 bg-white p-1">
          <TabsTrigger value="read" className="gap-1.5 text-sm">
            <BookOpen className="size-4" />
            Read it
          </TabsTrigger>
          <TabsTrigger value="check" className="gap-1.5 text-sm">
            <ShieldCheck className="size-4" />
            Check it
          </TabsTrigger>
        </TabsList>

        <TabsContent
          value="read"
          className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden px-4 pt-3 pb-2 data-[state=inactive]:hidden">
          <ApprovalDraftViewer
            excerpt={row.draftExcerpt}
            fullDraftContent={row.fullDraftContent}
            contentTitle={row.contentTitle}
            contentSummary={row.contentSummary}
            categoryLabel={row.categoryLabel}
            versionNumber={row.versionNumber}
            blockAttributions={row.blockAttributions}
            selectedSources={row.selectedSources}
            variant="sidebar"
            reviewContext
            fillHeight
          />
        </TabsContent>

        <TabsContent
          value="check"
          className="mt-0 min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-4 data-[state=inactive]:hidden">
          <p className="text-muted-foreground mb-3 text-sm">
            {isPending
              ? "Safety checks before this goes on the website."
              : "Approval record and safety checks for this article."}
          </p>
          <ApprovalReviewChecks
            row={row}
            onAcknowledgeVoice={handleAcknowledgeVoice}
            acknowledgingVoice={voiceLoading}
            onViewAudit={() => setAuditOpen(true)}
          />
        </TabsContent>
      </Tabs>

      {(showActionFooter || isApproved) ? (
        <div
          className={
            showActionFooter
              ? "shrink-0 border-t bg-white px-4 py-4 shadow-[0_-6px_20px_rgba(0,0,0,0.06)]"
              : "shrink-0 border-t bg-white px-4 py-3"
          }>
          {isApproved ? (
            <Button variant="outline" className="mb-0 h-11 w-full" onClick={() => setAuditOpen(true)}>
              See history
            </Button>
          ) : null}
          {isApproved && isScheduled && pack ? (
            <div className="mb-3 mt-3">
              <PlatformPackSchedulePanel
                row={pack}
                contentId={row.id}
                simple
                onSaved={onPackSaved}
              />
            </div>
          ) : null}
          <ApprovalActionsSection
            row={row}
            onAction={onAction}
            onPublish={onPublish}
            onSchedule={onSchedule}
            onRowUpdated={onRowUpdated}
            auditOpen={auditOpen}
            onAuditOpenChange={setAuditOpen}
          />
        </div>
      ) : (
        <ApprovalActionsSection
          row={row}
          onAction={onAction}
          onPublish={onPublish}
          onSchedule={onSchedule}
          onRowUpdated={onRowUpdated}
          auditOpen={auditOpen}
          onAuditOpenChange={setAuditOpen}
        />
      )}
    </div>
  );
}
