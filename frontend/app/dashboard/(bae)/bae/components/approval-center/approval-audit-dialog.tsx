"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { ApprovalAuditEvent, ApprovalCenterRow } from "@/lib/bae/types/dashboard.types";
import { formatBaeDateTime } from "@/lib/bae/format";

type ApprovalAuditDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  row: ApprovalCenterRow | null;
};

export function ApprovalAuditDialog({ open, onOpenChange, row }: ApprovalAuditDialogProps) {
  if (!row) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] w-full max-w-[calc(100%-2rem)] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="text-base leading-snug">
            Audit trail — {row.workPacketId}: {row.contentTitle}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-0 divide-y rounded-md border text-sm">
          {row.auditTrail.map((event: ApprovalAuditEvent, index) => (
            <div
              key={`${event.timestamp}-${index}`}
              className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[minmax(11rem,13rem)_1fr] sm:gap-4">
              <div className="text-muted-foreground shrink-0 text-xs sm:font-mono">
                {formatBaeDateTime(event.timestamp)}
              </div>
              <div className="min-w-0">
                <p className="font-medium">{event.status}</p>
                <p className="text-muted-foreground mt-0.5 text-xs leading-relaxed break-words">
                  {event.actor}
                  {event.note ? ` — ${event.note}` : ""}
                </p>
              </div>
            </div>
          ))}
        </div>
        <div className="flex justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
