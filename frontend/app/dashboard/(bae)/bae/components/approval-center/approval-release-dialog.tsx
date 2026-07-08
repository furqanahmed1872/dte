"use client";

import * as React from "react";
import { CalendarIcon, Loader2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ApprovalCenterRow } from "@/lib/bae/types/dashboard.types";

type ApprovalReleaseDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  row: ApprovalCenterRow | null;
  blockingReason?: string | null;
  onConfirm: (id: string, scheduledAt: string) => Promise<void>;
};

function defaultScheduleValue(): string {
  const date = new Date();
  date.setHours(date.getHours() + 24, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function ApprovalReleaseDialog({
  open,
  onOpenChange,
  row,
  blockingReason,
  onConfirm
}: ApprovalReleaseDialogProps) {
  const [loading, setLoading] = React.useState(false);
  const [scheduledAt, setScheduledAt] = React.useState(defaultScheduleValue);

  React.useEffect(() => {
    if (open) setScheduledAt(defaultScheduleValue());
  }, [open]);

  async function handleSchedule() {
    if (!row || !scheduledAt.trim()) return;
    setLoading(true);
    try {
      await onConfirm(row.id, new Date(scheduledAt).toISOString());
      onOpenChange(false);
    } finally {
      setLoading(false);
    }
  }

  const blocked = Boolean(blockingReason);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Schedule for later</AlertDialogTitle>
          <AlertDialogDescription>
            {row ? (
              <>
                <span className="text-foreground font-medium">{row.contentTitle}</span> will be
                approved now and published automatically at the time you choose.
              </>
            ) : (
              "Choose when this article should go live on the website."
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {blocked ? <p className="text-destructive text-sm">{blockingReason}</p> : null}

        <div className="space-y-2 py-2">
          <Label htmlFor="release-schedule-at">Go-live date and time</Label>
          <Input
            id="release-schedule-at"
            type="datetime-local"
            value={scheduledAt}
            disabled={blocked || loading}
            onChange={(e) => setScheduledAt(e.target.value)}
          />
        </div>

        <AlertDialogFooter className="flex-col gap-2 sm:flex-col sm:items-stretch">
          <Button
            disabled={blocked || loading || !scheduledAt.trim()}
            className="bg-[#0F6E56] hover:bg-[#0d5c48]"
            onClick={() => void handleSchedule()}>
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <>
                <CalendarIcon className="mr-2 size-4" />
                Approve and schedule
              </>
            )}
          </Button>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
