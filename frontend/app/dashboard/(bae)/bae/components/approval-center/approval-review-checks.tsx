"use client";

import * as React from "react";
import { CheckCircle2, ChevronRightIcon, XCircle } from "lucide-react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from "@/components/ui/collapsible";
import type { ApprovalCenterRow } from "@/lib/bae/types/dashboard.types";
import { ApprovalStatus, ClaimSupportStatus } from "@/lib/bae/types/enums";
import { hasBlockedClaims } from "@/lib/bae/services/bae-approval.service";
import { formatBaeDateTime } from "@/lib/bae/format";
import { riskLevelLabel } from "@/lib/bae/approval-copy";
import { ApprovalConfidentiality } from "./approval-confidentiality";
import { ApprovalVoiceCheck } from "./approval-voice-check";

type ApprovalReviewChecksProps = {
  row: ApprovalCenterRow;
  onAcknowledgeVoice?: () => Promise<void>;
  acknowledgingVoice?: boolean;
  onViewAudit?: () => void;
};

function claimStatusLabel(status: string): string {
  if (status === ClaimSupportStatus.SUPPORTED) return "Backed up";
  if (status === ClaimSupportStatus.NEEDS_REVIEW) return "Double-check";
  return "Problem — fix first";
}

function CheckCard({
  title,
  ok,
  children
}: {
  title: string;
  ok?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center gap-2">
        {ok === true ? (
          <CheckCircle2 className="size-5 text-[#0F6E56]" />
        ) : ok === false ? (
          <XCircle className="size-5 text-[#993C1D]" />
        ) : null}
        <p className="font-medium">{title}</p>
      </div>
      {children}
    </div>
  );
}

export function ApprovalReviewChecks({
  row,
  onAcknowledgeVoice,
  acknowledgingVoice = false,
  onViewAudit
}: ApprovalReviewChecksProps) {
  const [claimMapOpen, setClaimMapOpen] = React.useState(false);
  const isPending = row.approvalStatus === ApprovalStatus.PENDING;
  const isApproved = row.approvalStatus === ApprovalStatus.APPROVED;
  const blocked = hasBlockedClaims(row);
  const voiceOk = row.voiceCheck.status === "PASSED";
  const confidentialityOk =
    row.confidentialityCheck.status === "CLEAR" || row.confidentialityCheck.status === "RESOLVED";

  return (
    <div className="space-y-3">
      {isApproved && row.approvalRecord ? (
        <CheckCard title="You approved this" ok>
          <p className="text-muted-foreground text-sm">
            {row.approvalRecord.approver} · {formatBaeDateTime(row.approvalRecord.timestamp)}
          </p>
          {onViewAudit ? (
            <button
              type="button"
              className="mt-2 text-sm font-medium text-[#0F6E56] underline"
              onClick={onViewAudit}>
              See full history
            </button>
          ) : null}
        </CheckCard>
      ) : null}

      <CheckCard title="Where the facts come from" ok>
        <p className="text-sm">{row.sourceSupport}</p>
      </CheckCard>

      <CheckCard title="How careful to be" ok={!blocked}>
        <p className="text-sm">{riskLevelLabel(row.claimSensitivity)}</p>

        <Collapsible open={claimMapOpen} onOpenChange={setClaimMapOpen} className="mt-3">
          <CollapsibleTrigger className="flex items-center gap-1.5 text-sm font-medium text-[#0F6E56] [&[data-state=open]>svg]:rotate-90">
            <ChevronRightIcon className="size-4 shrink-0 transition-transform" />
            See every claim in this article
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-3 space-y-2">
            {row.claimMap.map((claim) => (
              <div key={claim.claimText} className="rounded-lg border bg-[#FAFAF8] p-3 text-sm">
                <p>{claim.claimText}</p>
                <p className="text-muted-foreground mt-1 text-xs">
                  {claimStatusLabel(claim.status)} · from {claim.sourceSupport}
                </p>
              </div>
            ))}
          </CollapsibleContent>
        </Collapsible>

        {blocked && isPending ? (
          <p className="mt-2 text-sm text-[#993C1D]">
            Some claims are not backed up yet. Fix those before approving.
          </p>
        ) : null}
      </CheckCard>

      <CheckCard title="Does it sound like us?" ok={voiceOk}>
        <ApprovalVoiceCheck
          voiceCheck={row.voiceCheck}
          acknowledging={acknowledgingVoice}
          onAcknowledge={onAcknowledgeVoice}
          plainLanguage
        />
      </CheckCard>

      <CheckCard title="Any private client info?" ok={confidentialityOk}>
        <ApprovalConfidentiality confidentialityCheck={row.confidentialityCheck} plainLanguage />
      </CheckCard>
    </div>
  );
}
