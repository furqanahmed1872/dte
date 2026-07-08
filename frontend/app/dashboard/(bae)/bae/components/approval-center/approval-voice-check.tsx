"use client";

import * as React from "react";
import { ChevronRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from "@/components/ui/collapsible";
import { hasBlockingVoiceFlags } from "@/lib/bae/approval-center-helpers";
import type { VoiceCheck } from "@/lib/bae/types/dashboard.types";

type ApprovalVoiceCheckProps = {
  voiceCheck: VoiceCheck;
  onAcknowledge?: () => Promise<void>;
  acknowledging?: boolean;
  plainLanguage?: boolean;
};

export function ApprovalVoiceCheck({
  voiceCheck,
  onAcknowledge,
  acknowledging = false,
  plainLanguage = false
}: ApprovalVoiceCheckProps) {
  const [open, setOpen] = React.useState(() => hasBlockingVoiceFlags(voiceCheck));
  const flagCount = voiceCheck.flags?.length ?? 0;
  const passed = voiceCheck.status === "PASSED";
  const needsAcknowledgment = hasBlockingVoiceFlags(voiceCheck);

  if (plainLanguage) {
    if (passed) {
      return <p className="text-sm">{voiceCheck.summary}</p>;
    }

    return (
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger className="flex items-start gap-1 text-left text-sm [&[data-state=open]>svg]:rotate-90">
          <ChevronRightIcon className="mt-0.5 size-4 shrink-0 transition-transform" />
          <span>
            <span className="text-[#854F0B]">
              {flagCount} wording issue{flagCount === 1 ? "" : "s"} to review
            </span>
            {" — "}
            {voiceCheck.summary}
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-2 space-y-3 rounded-lg border bg-[#FFF8E1] p-3 text-sm">
          {(voiceCheck.flags ?? []).map((flag) => (
            <div key={flag.original} className="space-y-1">
              <p>
                <span className="font-medium">Was:</span> &quot;{flag.original}&quot;
              </p>
              <p>
                <span className="font-medium">Why:</span> {flag.reason}
              </p>
              <p>
                <span className="font-medium">Suggested:</span> &quot;{flag.revised}&quot;
              </p>
            </div>
          ))}
          {needsAcknowledgment && onAcknowledge ? (
            <Button
              type="button"
              variant="outline"
              className="w-full border-[#F0D090] bg-white text-[#854F0B] hover:bg-[#FFF8E1]"
              disabled={acknowledging}
              onClick={() => void onAcknowledge()}>
              {acknowledging ? "Saving…" : "I reviewed the wording — continue"}
            </Button>
          ) : null}
        </CollapsibleContent>
      </Collapsible>
    );
  }

  return (
    <div>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide">Voice check</p>
      {passed ? (
        <p className="text-sm">
          <span className="text-[#0F6E56]">✓ Passed</span>
          <span className="text-muted-foreground"> — </span>
          <span>&quot;{voiceCheck.summary}&quot;</span>
        </p>
      ) : (
        <Collapsible open={open} onOpenChange={setOpen}>
          <div className="text-sm">
            <CollapsibleTrigger className="flex items-start gap-1 text-left hover:opacity-80 [&[data-state=open]>svg]:rotate-90">
              <ChevronRightIcon className="mt-0.5 size-3.5 shrink-0 transition-transform duration-200" />
              <span>
                <span className="text-[#854F0B]">⚠ {flagCount} flag{flagCount === 1 ? "" : "s"}</span>
                <span className="text-muted-foreground"> — </span>
                <span>&quot;{voiceCheck.summary}&quot;</span>
              </span>
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent className="mt-2 space-y-2 rounded-md border bg-[#FFF8E1] p-3 text-xs">
            {(voiceCheck.flags ?? []).map((flag) => (
              <div key={flag.original} className="space-y-1">
                <p>
                  <span className="font-semibold">Original:</span> &quot;{flag.original}&quot;
                </p>
                <p>
                  <span className="font-semibold">Reason:</span> {flag.reason}
                </p>
                <p>
                  <span className="font-semibold">Revised:</span> &quot;{flag.revised}&quot;
                </p>
                {flag.acknowledgedAt ? (
                  <p className="text-[#0F6E56]">Acknowledged by CPA</p>
                ) : null}
              </div>
            ))}
            {needsAcknowledgment && onAcknowledge ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-2 border-[#F0D090] bg-white text-[#854F0B] hover:bg-[#FFF8E1]"
                disabled={acknowledging}
                onClick={() => void onAcknowledge()}>
                {acknowledging ? "Acknowledging…" : "Acknowledge flags — wording reviewed"}
              </Button>
            ) : null}
            {!needsAcknowledgment && flagCount > 0 ? (
              <p className="text-[#0F6E56]">All voice flags acknowledged — approval may proceed.</p>
            ) : null}
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}
