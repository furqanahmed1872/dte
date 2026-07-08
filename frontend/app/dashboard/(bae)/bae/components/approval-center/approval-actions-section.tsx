"use client";

import * as React from "react";
import { CalendarIcon, CheckIcon, PencilIcon, XIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import type { ApprovalCenterRow, ApprovalRejectReason } from "@/lib/bae/types/dashboard.types";
import { ApprovalStatus } from "@/lib/bae/types/enums";
import { approvalGateReason } from "@/lib/bae/approval-copy";
import { canApproveItem } from "@/lib/bae/services/bae-approval.service";
import { ApprovalAuditDialog } from "./approval-audit-dialog";
import { ApprovalReleaseDialog } from "./approval-release-dialog";

const REJECT_REASONS: { value: ApprovalRejectReason; label: string }[] = [
  { value: "UNSUPPORTED_CLAIM", label: "Facts are not backed up" },
  { value: "BRAND_TONE", label: "Does not sound like us" },
  { value: "CONFIDENTIALITY_RISK", label: "Might share private info" },
  { value: "OUT_OF_SCOPE", label: "Wrong topic" },
  { value: "OTHER", label: "Other reason" }
];

type ApprovalActionsSectionProps = {
  row: ApprovalCenterRow;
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
  onRowUpdated?: (row: ApprovalCenterRow) => void;
  onPublish: (id: string) => Promise<void>;
  onSchedule: (id: string, scheduledAt: string) => Promise<void>;
  auditOpen?: boolean;
  onAuditOpenChange?: (open: boolean) => void;
};

export function ApprovalActionsSection({
  row,
  onAction,
  onPublish,
  onSchedule,
  auditOpen: auditOpenProp,
  onAuditOpenChange
}: ApprovalActionsSectionProps) {
  const [revisionOpen, setRevisionOpen] = React.useState(false);
  const [revisionNote, setRevisionNote] = React.useState("");
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [approveOpen, setApproveOpen] = React.useState(false);
  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const [rejectReason, setRejectReason] = React.useState<ApprovalRejectReason | "">("");
  const [rejectDetail, setRejectDetail] = React.useState("");
  const [auditOpenInternal, setAuditOpenInternal] = React.useState(false);
  const [loading, setLoading] = React.useState<string | null>(null);

  const auditOpen = auditOpenProp ?? auditOpenInternal;
  const setAuditOpen = onAuditOpenChange ?? setAuditOpenInternal;

  const isApproved = row.approvalStatus === ApprovalStatus.APPROVED;
  const isPending = row.approvalStatus === ApprovalStatus.PENDING;
  const isRevisionRequired = row.approvalStatus === ApprovalStatus.REVISION_REQUIRED;
  const isHeld = row.approvalStatus === ApprovalStatus.HOLD;
  const isEscalated = row.approvalStatus === ApprovalStatus.ESCALATED;
  const isRejected = row.approvalStatus === ApprovalStatus.REJECTED;
  const approveGate = canApproveItem(row);

  async function handleScheduleConfirm(id: string, scheduledAt: string) {
    setLoading("schedule");
    try {
      await onSchedule(id, scheduledAt);
      setScheduleOpen(false);
      toast.success("Scheduled — it will go live automatically at that time.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not schedule. Try again.");
      throw error;
    } finally {
      setLoading(null);
    }
  }

  async function handlePublish() {
    setLoading("approve");
    try {
      await onPublish(row.id);
      setApproveOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not publish. Try again.");
    } finally {
      setLoading(null);
    }
  }

  async function runAction(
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
    setLoading(action);
    try {
      await onAction(row.id, action, payload);
      if (action === "acknowledge_voice") {
        toast.success("Noted. You can approve when you are ready.");
      }
      if (action === "hold") toast.success("On hold — it will not publish until you release it.");
      if (action === "escalate") toast.success("Sent to a senior reviewer.");
      if (action === "release") toast.success("Back in your review list.");
      if (action === "revision") {
        toast.success(isRevisionRequired ? "Note updated." : "Sent back for edits.");
        setRevisionOpen(false);
        setRevisionNote("");
      }
      if (action === "reject") {
        toast.success("Marked as not approved.");
        setRejectOpen(false);
        setRejectReason("");
        setRejectDetail("");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong. Try again.";
      toast.error(approvalGateReason(message) ?? message);
    } finally {
      setLoading(null);
    }
  }

  if (isApproved) {
    return <ApprovalAuditDialog open={auditOpen} onOpenChange={setAuditOpen} row={row} />;
  }

  return (
    <>
      {row.isLocked || isRejected ? (
        <div className="space-y-2 text-center">
          <p className="text-muted-foreground text-sm">This article was not approved and is locked.</p>
          <Button variant="outline" onClick={() => setAuditOpen(true)}>
            See history
          </Button>
        </div>
      ) : isRevisionRequired ? (
        <div className="space-y-3">
          <div className="rounded-lg border border-amber-200 bg-[#FFF8E1] px-4 py-3 text-sm text-[#854F0B]">
            <p className="font-medium">Waiting for edits</p>
            {row.revisionNote ? (
              <p className="mt-1 whitespace-pre-wrap">{row.revisionNote}</p>
            ) : (
              <p className="mt-1">Someone is updating this article.</p>
            )}
          </div>
          <Button
            variant="outline"
            disabled={loading !== null}
            className="w-full"
            onClick={() => setRevisionOpen((v) => !v)}>
            <PencilIcon className="mr-2 size-4" />
            Update note
          </Button>
          {revisionOpen ? (
            <div className="space-y-2 rounded-lg border bg-[#FAFAF8] p-3">
              <Label htmlFor={`revision-update-${row.id}`} className="text-sm">
                What should they change?
              </Label>
              <Textarea
                id={`revision-update-${row.id}`}
                value={revisionNote}
                onChange={(e) => setRevisionNote(e.target.value)}
                rows={3}
                placeholder="Example: Please fix the date in paragraph 2."
                className="text-sm"
              />
              <Button
                className="w-full"
                disabled={!revisionNote.trim() || loading !== null}
                onClick={() => runAction("revision", { revisionNote: revisionNote.trim() })}>
                Save note
              </Button>
            </div>
          ) : null}
          <Button variant="outline" className="w-full" onClick={() => setAuditOpen(true)}>
            See history
          </Button>
        </div>
      ) : isHeld ? (
        <div className="flex flex-col gap-2">
          <Button
            disabled={loading !== null}
            className="h-11 w-full border-[#9FE1CB] bg-[#E1F5EE] text-[#0F6E56] hover:bg-[#d4f0e8]"
            onClick={() => runAction("release")}>
            Put back in my review list
          </Button>
          <Button variant="outline" className="w-full" onClick={() => setAuditOpen(true)}>
            See history
          </Button>
        </div>
      ) : isEscalated ? (
        <div className="flex flex-col gap-2">
          <Button
            disabled={loading !== null}
            className="h-11 w-full border-[#9FE1CB] bg-[#E1F5EE] text-[#0F6E56] hover:bg-[#d4f0e8]"
            onClick={() => runAction("release")}>
            Mark as resolved
          </Button>
          <Button variant="outline" className="w-full" onClick={() => setAuditOpen(true)}>
            See history
          </Button>
        </div>
      ) : isPending ? (
        <div className="space-y-3">
          {!approveGate.allowed && approveGate.reason ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-center text-sm text-amber-900">
              {approvalGateReason(approveGate.reason)}
            </p>
          ) : (
            <p className="text-muted-foreground text-center text-sm">What would you like to do?</p>
          )}

          <Button
            disabled={!approveGate.allowed || loading !== null}
            className="h-12 w-full text-base border-[#9FE1CB] bg-[#0F6E56] text-white hover:bg-[#0d5c48]"
            onClick={() => setApproveOpen(true)}>
            <CheckIcon className="mr-2 size-5" />
            Publish now
          </Button>

          <Button
            variant="outline"
            disabled={!approveGate.allowed || loading !== null}
            className="h-11 w-full"
            onClick={() => setScheduleOpen(true)}>
            <CalendarIcon className="mr-2 size-4" />
            Schedule for later
          </Button>

          <Button
            variant="outline"
            disabled={loading !== null}
            className="h-11 w-full"
            onClick={() => setRevisionOpen((v) => !v)}>
            <PencilIcon className="mr-2 size-4" />
            Send back for changes
          </Button>

          <Button
            disabled={loading !== null}
            variant="outline"
            className="h-11 w-full border-[#F5C4B3] text-[#993C1D] hover:bg-[#FAECE7]"
            onClick={() => setRejectOpen(true)}>
            <XIcon className="mr-2 size-4" />
            Do not publish
          </Button>

          {revisionOpen ? (
            <div className="space-y-2 rounded-lg border bg-[#FAFAF8] p-3">
              <Label htmlFor={`revision-${row.id}`} className="text-sm">
                What should they change?
              </Label>
              <Textarea
                id={`revision-${row.id}`}
                value={revisionNote}
                onChange={(e) => setRevisionNote(e.target.value)}
                rows={3}
                placeholder="Example: Please fix the date in paragraph 2."
                className="text-sm"
              />
              <Button
                className="w-full"
                disabled={!revisionNote.trim() || loading !== null}
                onClick={() => runAction("revision", { revisionNote: revisionNote.trim() })}>
                Send note
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <Button variant="outline" className="w-full" onClick={() => setAuditOpen(true)}>
          See history
        </Button>
      )}

      <AlertDialog open={approveOpen} onOpenChange={setApproveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Publish this article?</AlertDialogTitle>
            <AlertDialogDescription>
              This approves the article under your name and publishes it on the website immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading !== null}>Go back</AlertDialogCancel>
            <AlertDialogAction
              disabled={loading !== null}
              className="bg-[#0F6E56] hover:bg-[#0d5c48]"
              onClick={() => void handlePublish()}>
              Yes, publish now
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ApprovalReleaseDialog
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
        row={row}
        blockingReason={!approveGate.allowed ? approvalGateReason(approveGate.reason) : null}
        onConfirm={handleScheduleConfirm}
      />

      <AlertDialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Do not publish this article?</AlertDialogTitle>
            <AlertDialogDescription>
              Pick a reason. This article will be locked and cannot be approved from here again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>Why not?</Label>
              <Select
                value={rejectReason}
                onValueChange={(v) => setRejectReason(v as ApprovalRejectReason)}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a reason" />
                </SelectTrigger>
                <SelectContent>
                  {REJECT_REASONS.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>More detail (optional)</Label>
              <Input
                value={rejectDetail}
                onChange={(e) => setRejectDetail(e.target.value)}
                placeholder="Add a short note..."
              />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Go back</AlertDialogCancel>
            <AlertDialogAction
              disabled={!rejectReason}
              className="bg-[#993C1D] hover:bg-[#7a3017]"
              onClick={() =>
                runAction("reject", {
                  rejectReason: rejectReason as ApprovalRejectReason,
                  rejectDetail: rejectDetail || undefined
                })
              }>
              Yes, do not publish
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ApprovalAuditDialog open={auditOpen} onOpenChange={setAuditOpen} row={row} />
    </>
  );
}
