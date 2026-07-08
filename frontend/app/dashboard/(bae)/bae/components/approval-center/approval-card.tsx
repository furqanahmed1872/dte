"use client";

import * as React from "react";
import {
  CheckIcon,
  ChevronRightIcon,
  LockIcon,
  PencilIcon,
  XIcon
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { ApprovalCenterRow, ApprovalRejectReason } from "@/lib/bae/types/dashboard.types";
import { ApprovalStatus, ClaimSupportStatus } from "@/lib/bae/types/enums";
import { canApproveItem, hasBlockedClaims, baeApprovalService } from "@/lib/bae/services/bae-approval.service";
import { baePlatformPackService } from "@/lib/bae/services/bae-platform-pack.service";
import { formatBaeDateTime, formatEnumLabel, formatPublishPlatformName } from "@/lib/bae/format";
import { cn } from "@/lib/utils";
import { ApprovalAuditDialog } from "./approval-audit-dialog";
import { ApprovalReleaseDialog } from "./approval-release-dialog";
import { ApprovalConfidentiality } from "./approval-confidentiality";
import { ApprovalDraftViewer } from "./approval-draft-viewer";
import { ApprovalVoiceCheck } from "./approval-voice-check";

const REJECT_REASONS: { value: ApprovalRejectReason; label: string }[] = [
  { value: "UNSUPPORTED_CLAIM", label: "Unsupported claim" },
  { value: "BRAND_TONE", label: "Brand tone issue" },
  { value: "CONFIDENTIALITY_RISK", label: "Confidentiality risk" },
  { value: "OUT_OF_SCOPE", label: "Out of scope" },
  { value: "OTHER", label: "Other" }
];

type ApprovalCardProps = {
  row: ApprovalCenterRow;
  selected: boolean;
  highlighted: boolean;
  embedded?: boolean;
  hideCheckbox?: boolean;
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
  onRowUpdated?: (row: ApprovalCenterRow) => void;
};

export function ApprovalCard({
  row,
  selected,
  highlighted,
  embedded = false,
  hideCheckbox = false,
  onSelectChange,
  onAction,
  onRowUpdated
}: ApprovalCardProps) {
  // const [evidenceOpen, setEvidenceOpen] = React.useState(false);
  const [claimMapOpen, setClaimMapOpen] = React.useState(false);
  const [revisionOpen, setRevisionOpen] = React.useState(false);
  const [revisionNote, setRevisionNote] = React.useState("");
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [rejectReason, setRejectReason] = React.useState<ApprovalRejectReason | "">("");
  const [rejectDetail, setRejectDetail] = React.useState("");
  const [auditOpen, setAuditOpen] = React.useState(false);
  const [releaseOpen, setReleaseOpen] = React.useState(false);
  const [loading, setLoading] = React.useState<string | null>(null);

  const isApproved = row.approvalStatus === ApprovalStatus.APPROVED;
  const isPending = row.approvalStatus === ApprovalStatus.PENDING;
  const isRevisionRequired = row.approvalStatus === ApprovalStatus.REVISION_REQUIRED;
  const isHeld = row.approvalStatus === ApprovalStatus.HOLD;
  const isEscalated = row.approvalStatus === ApprovalStatus.ESCALATED;
  const isRejected = row.approvalStatus === ApprovalStatus.REJECTED;
  const approveGate = canApproveItem(row);
  const blocked = hasBlockedClaims(row);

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
      if (action === "approve") toast.success("Approved — content moves to scheduling queue.");
      if (action === "acknowledge_voice") toast.success("Voice flags acknowledged — you may approve when ready.");
      if (action === "hold") toast.success("Item held — will not schedule until released.");
      if (action === "escalate") toast.success("Escalated — flagged for senior review.");
      if (action === "release") toast.success("Item released — returned to pending review queue.");
      if (action === "revision") {
        toast.success("Revision requested — sent back to reviewer.");
        setRevisionOpen(false);
        setRevisionNote("");
      }
      if (action === "reject") {
        toast.success("Content rejected — item locked.");
        setRejectOpen(false);
        setRejectReason("");
        setRejectDetail("");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed");
    } finally {
      setLoading(null);
    }
  }

  const Wrapper = embedded ? "div" : Card;
  const wrapperClass = embedded
    ? undefined
    : highlighted
      ? "ring-2 ring-[#BA7517] ring-offset-2"
      : undefined;

  return (
    <>
      <Wrapper id={`approval-card-${row.id}`} className={wrapperClass}>
        <CardHeader className={embedded ? "space-y-2 px-0 pt-0 pb-2" : undefined}>
          {embedded ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={isApproved ? "default" : "secondary"}>
                {formatEnumLabel(row.approvalStatus)}
              </Badge>
              <Badge variant="outline">{formatPublishPlatformName(row.platform)}</Badge>
              <span className="text-muted-foreground text-xs">
                Submitted {formatBaeDateTime(row.submittedAt)}
              </span>
              <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px]">
                v{row.versionNumber}
              </span>
            </div>
          ) : (
            <div className="flex items-start gap-3">
              {isPending && !hideCheckbox && (
                <Checkbox
                  className="mt-1"
                  checked={selected}
                  onCheckedChange={(v) => onSelectChange(v === true)}
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-primary text-base">{row.contentTitle}</CardTitle>
                  <Badge variant={isApproved ? "default" : "secondary"}>
                    {formatEnumLabel(row.approvalStatus)}
                  </Badge>
                </div>
                <p className="text-muted-foreground mt-1 text-sm">
                  {formatPublishPlatformName(row.platform)} · Submitted {formatBaeDateTime(row.submittedAt)}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <span className="rounded-full bg-[#F1EFE8] px-2 py-0.5 font-mono text-[11px] text-[#5F5E5A]">
                    v{row.versionNumber}
                  </span>
                </div>
              </div>
            </div>
          )}

          {row.modifiedAfterApproval && (
            <div className="rounded-md border border-amber-200 bg-[#FFF8E1] px-3 py-2 text-xs text-[#854F0B]">
              Content was modified after approval — re-approval required.
            </div>
          )}
        </CardHeader>

        <CardContent className={cn("grid gap-3 py-2", embedded ? "grid-cols-1 px-0" : "md:grid-cols-2")}>
          <ApprovalDraftViewer
            excerpt={row.draftExcerpt}
            fullDraftContent={row.fullDraftContent}
            contentTitle={row.contentTitle}
            contentSummary={row.contentSummary}
            categoryLabel={row.categoryLabel}
            versionNumber={row.versionNumber}
            blockAttributions={row.blockAttributions}
            selectedSources={row.selectedSources}
            variant={embedded ? "sidebar" : "default"}
          />
          {embedded ? <Separator /> : null}
          <div className="space-y-3">
            <div>
              <p className="mb-1 text-xs font-semibold tracking-wide uppercase">Source support</p>
              <p className="text-sm">{row.sourceSupport}</p>
              <p className="text-muted-foreground text-xs">
                {formatEnumLabel(row.sourceAuthorityLevel)} · {formatEnumLabel(row.sourceFreshness)}
              </p>

              {/* {row.evidencePacket && (
                <Collapsible open={evidenceOpen} onOpenChange={setEvidenceOpen} className="mt-2">
                  <CollapsibleTrigger className="flex items-center gap-1.5 text-xs font-medium text-[#0F6E56] transition-colors hover:text-[#0d5c48] [&[data-state=open]>svg]:rotate-90">
                    <ChevronRightIcon className="size-3.5 shrink-0 transition-transform duration-300 ease-out" />
                    View Evidence Packet
                  </CollapsibleTrigger>
                  <CollapsibleContent className="mt-2">
                    <div className="rounded-md border-l-[3px] border-[#0F6E56] bg-[#E1F5EE] p-3 text-xs">
                      <dl className="grid gap-1.5">
                        <Field label="Evidence Packet ID" value={row.evidencePacket.evidencePacketId} mono />
                        <Field label="Authority Level" value={row.evidencePacket.authorityLevel} />
                        <Field label="Jurisdiction" value={row.evidencePacket.jurisdiction} />
                        <Field label="Source Freshness" value={row.evidencePacket.sourceFreshness} />
                        <Field
                          label="Confidence Classification"
                          value={row.evidencePacket.confidenceClassification}
                        />
                        <Field label="Permitted claims" value={row.evidencePacket.permittedClaims} />
                        <Field label="Blocked claims" value={row.evidencePacket.blockedClaims} />
                        <Field label="Contradiction status" value={row.evidencePacket.contradictionStatus} />
                        <Field label="Last validated" value={row.evidencePacket.lastValidated} />
                      </dl>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              )} */}
            </div>

            <div>
              <p className="mb-1 text-xs font-semibold tracking-wide uppercase">
                Claim sensitivity
              </p>
              <Badge variant="outline">{formatEnumLabel(row.claimSensitivity)}</Badge>

              <Collapsible open={claimMapOpen} onOpenChange={setClaimMapOpen} className="mt-2">
                <CollapsibleTrigger className="flex items-center gap-1.5 text-xs font-medium text-[#0F6E56] transition-colors hover:text-[#0d5c48] [&[data-state=open]>svg]:rotate-90">
                  <ChevronRightIcon className="size-3.5 shrink-0 transition-transform duration-300 ease-out" />
                  View Claim Map
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <div className="overflow-hidden rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-xs">Claim</TableHead>
                          <TableHead className="text-xs">Classification</TableHead>
                          <TableHead className="text-xs">Support</TableHead>
                          <TableHead className="text-xs">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {row.claimMap.map((claim) => (
                          <TableRow key={claim.claimText}>
                            <TableCell className="text-xs">{claim.claimText}</TableCell>
                            <TableCell className="text-xs">
                              {formatEnumLabel(claim.classification)}
                            </TableCell>
                            <TableCell className="text-xs">{claim.sourceSupport}</TableCell>
                            <TableCell className="text-xs">
                              <ClaimStatusBadge status={claim.status} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {blocked && isPending && (
                <p className="mt-2 text-xs text-[#993C1D]">
                  One or more claims are blocked. Resolve before approving.
                </p>
              )}
            </div>

            <ApprovalVoiceCheck
              voiceCheck={row.voiceCheck}
              acknowledging={loading === "acknowledge_voice"}
              onAcknowledge={() => runAction("acknowledge_voice")}
            />

            <ApprovalConfidentiality confidentialityCheck={row.confidentialityCheck} />

            {/* <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide">Reviewer → Approver</p>
              <p className="text-sm">
                {row.reviewerName} → {row.approverName}
              </p>
            </div> */}
          </div>
        </CardContent>

        <CardContent className="border-t pt-4">
          {isApproved && row.approvalRecord ? (
            <div className="rounded-md border-l-[3px] border-[#0F6E56] bg-[#E1F5EE] p-4 text-sm">
              <div className="mb-2 flex items-center gap-2 font-semibold text-[#0F6E56]">
                <LockIcon className="size-4" />
                APPROVED
              </div>
              <p>Approver: {row.approvalRecord.approver}</p>
              <p>Timestamp: {formatBaeDateTime(row.approvalRecord.timestamp)}</p>
              <p>Version approved: v{row.approvalRecord.versionApproved}</p>
              {/* <p>Work Packet: {row.approvalRecord.workPacketId}</p> */}
              <button
                type="button"
                className="mt-3 text-xs font-medium text-[#0F6E56] underline"
                onClick={() => setAuditOpen(true)}>
                View Full Audit Log
              </button>
            </div>
          ) : isApproved ? (
            <Button variant="outline" size="sm" onClick={() => setAuditOpen(true)}>
              View Record
            </Button>
          ) : row.isLocked || isRejected ? (
            <div className="space-y-2">
              <p className="text-muted-foreground text-sm">This item is locked after rejection.</p>
              <Button variant="outline" size="sm" onClick={() => setAuditOpen(true)}>
                View Record
              </Button>
            </div>
          ) : isRevisionRequired ? (
            <div className="space-y-3">
              <div className="rounded-md border border-amber-200 bg-[#FFF8E1] px-3 py-3 text-sm text-[#854F0B]">
                <p className="font-semibold">Revision requested</p>
                {row.revisionNote ? (
                  <p className="mt-1 whitespace-pre-wrap">{row.revisionNote}</p>
                ) : (
                  <p className="mt-1">
                    Awaiting reviewer revision — item must re-enter the queue after edits.
                  </p>
                )}
              </div>
              <Button variant="outline" size="sm" onClick={() => setAuditOpen(true)}>
                View Record
              </Button>
            </div>
          ) : isHeld ? (
            <div className="space-y-3">
              <div className="rounded-md border border-[#F0D090] bg-[#FFF8E1] px-3 py-3 text-sm text-[#854F0B]">
                <p className="font-semibold">On hold</p>
                <p className="mt-1">This item will not schedule until released.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={loading !== null}
                  className="border-[#9FE1CB] bg-[#E1F5EE] text-[#0F6E56] hover:bg-[#E1F5EE]"
                  onClick={() => runAction("release")}>
                  Release
                </Button>
                <Button variant="outline" size="sm" onClick={() => setAuditOpen(true)}>
                  View Record
                </Button>
              </div>
            </div>
          ) : isEscalated ? (
            <div className="space-y-3">
              <div className="rounded-md border border-[#C5C0F5] bg-[#EEEDFE] px-3 py-3 text-sm text-[#534AB7]">
                <p className="font-semibold">Escalated for senior review</p>
                <p className="mt-1">Flagged for approver attention — release when resolved.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={loading !== null}
                  className="border-[#9FE1CB] bg-[#E1F5EE] text-[#0F6E56] hover:bg-[#E1F5EE]"
                  onClick={() => runAction("release")}>
                  Clear escalation
                </Button>
                <Button variant="outline" size="sm" onClick={() => setAuditOpen(true)}>
                  View Record
                </Button>
              </div>
            </div>
          ) : isPending ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span>
                        <Button
                          size="sm"
                          disabled={!approveGate.allowed || loading !== null}
                          className="border-[#9FE1CB] bg-[#E1F5EE] text-[#0F6E56] hover:bg-[#E1F5EE]"
                          onClick={() => setReleaseOpen(true)}>
                          <CheckIcon className="mr-1 size-3.5" />
                          Approve
                        </Button>
                      </span>
                    </TooltipTrigger>
                    {!approveGate.allowed && approveGate.reason && (
                      <TooltipContent>{approveGate.reason}</TooltipContent>
                    )}
                  </Tooltip>
                </TooltipProvider>

                {/* {approveGate.reason && (
                  <p className="w-full text-xs text-[#993C1D]">{approveGate.reason}</p>
                )} */}

                <Button
                  size="sm"
                  variant="outline"
                  disabled={loading !== null}
                  onClick={() => setRevisionOpen((v) => !v)}>
                  <PencilIcon className="mr-1 size-3.5" />
                  Request Revision
                </Button>
                <Button
                  size="sm"
                  disabled={loading !== null}
                  className="border-[#F5C4B3] bg-[#FAECE7] text-[#993C1D] hover:bg-[#FAECE7]"
                  onClick={() => setRejectOpen(true)}>
                  <XIcon className="mr-1 size-3.5" />
                  Reject
                </Button>
              </div>

              {revisionOpen && (
                <div className="space-y-2 rounded-md border p-3">
                  <Label htmlFor={`revision-${row.id}`} className="text-xs">
                    Revision note for reviewer
                  </Label>
                  <Textarea
                    id={`revision-${row.id}`}
                    value={revisionNote}
                    onChange={(e) => setRevisionNote(e.target.value)}
                    rows={2}
                    className="text-sm"
                  />
                  <Button
                    size="sm"
                    disabled={!revisionNote.trim() || loading !== null}
                    onClick={() => runAction("revision", { revisionNote: revisionNote.trim() })}>
                    Send
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setAuditOpen(true)}>
              View Record
            </Button>
          )}
        </CardContent>
      </Wrapper>

      <AlertDialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject content</AlertDialogTitle>
            <AlertDialogDescription>
              A reason is required. This item will be locked and cannot be re-approved from this
              screen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs">Reason</Label>
              <Select
                value={rejectReason}
                onValueChange={(v) => setRejectReason(v as ApprovalRejectReason)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select reason" />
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
              <Label className="text-xs">Additional detail (optional)</Label>
              <Input value={rejectDetail} onChange={(e) => setRejectDetail(e.target.value)} />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!rejectReason}
              className="bg-[#993C1D] hover:bg-[#7a3017]"
              onClick={() =>
                runAction("reject", {
                  rejectReason: rejectReason as ApprovalRejectReason,
                  rejectDetail: rejectDetail || undefined
                })
              }>
              Confirm reject
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ApprovalAuditDialog open={auditOpen} onOpenChange={setAuditOpen} row={row} />

      <ApprovalReleaseDialog
        open={releaseOpen}
        onOpenChange={setReleaseOpen}
        row={row}
        blockingReason={!approveGate.allowed ? approveGate.reason : null}
        onConfirm={async (id, scheduledAt) => {
          const intent = await baeApprovalService.releaseScheduleIntent(id);
          await baePlatformPackService.schedulePack(intent.platformPackId, { scheduledAt });
          const updated = await baeApprovalService.refreshApprovalRow(id);
          onRowUpdated?.(updated);
        }}
      />
    </>
  );
}

/* function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={mono ? "font-mono" : undefined}>{value}</dd>
    </div>
  );
} */

function ClaimStatusBadge({ status }: { status: string }) {
  if (status === ClaimSupportStatus.SUPPORTED) {
    return <span className="text-[#0F6E56]">✓ Supported</span>;
  }
  if (status === ClaimSupportStatus.NEEDS_REVIEW) {
    return <span className="text-[#854F0B]">⚠ Needs review</span>;
  }
  return <span className="text-[#993C1D]">✕ Blocked</span>;
}
