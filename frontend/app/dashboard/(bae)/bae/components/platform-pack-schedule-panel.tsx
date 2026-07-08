"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarIcon, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBaeDateTime, formatEnumLabel } from "@/lib/bae/format";
import { baePlatformPackService } from "@/lib/bae/services/bae-platform-pack.service";
import type { PlatformPackRow } from "@/lib/bae/types/dashboard.types";

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

type PlatformPackSchedulePanelProps = {
  row: PlatformPackRow;
  onSaved: () => Promise<void>;
  contentId?: string;
  /** Plain labels for the Approvals sidebar */
  simple?: boolean;
};

export function PlatformPackSchedulePanel({
  row,
  onSaved,
  contentId,
  simple = false
}: PlatformPackSchedulePanelProps) {
  const [scheduledAt, setScheduledAt] = useState("");
  const [scheduling, setScheduling] = useState(false);

  useEffect(() => {
    setScheduledAt(toDatetimeLocalValue(row.scheduledAt ?? null));
  }, [row]);

  async function handleSchedule() {
    if (!scheduledAt) return;
    setScheduling(true);
    try {
      const iso = new Date(scheduledAt).toISOString();
      await baePlatformPackService.schedulePack(row.id, { scheduledAt: iso });
      toast.success(simple ? "Date saved! It will go live at that time." : "Scheduled — ready for website when the time arrives");
      await onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not schedule");
    } finally {
      setScheduling(false);
    }
  }

  const isPublished = row.publishStatus === "PUBLISHED";
  const canSchedule = !isPublished && scheduledAt.trim().length > 0;

  return (
    <div className="space-y-4 rounded-xl border bg-white p-4 shadow-sm">
      {!simple ? (
        <div>
          <h3 className="text-sm font-semibold">Publish schedule</h3>
          <p className="text-muted-foreground mt-0.5 text-xs">
            {formatEnumLabel(row.platform)} · Draft preview is above — set go-live time here only.
          </p>
        </div>
      ) : null}

      {isPublished ? (
        <div className="rounded-lg border bg-[#E1F5EE]/50 p-4 text-sm">
          <p className="font-medium text-[#0F6E56]">Live on the website</p>
          {row.publishedAt ? (
            <p className="text-muted-foreground mt-1 text-sm">
              Went live {formatBaeDateTime(row.publishedAt)}
            </p>
          ) : null}
          {row.platformUrl ? (
            <a
              href={row.platformUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-[#0F6E56] hover:underline"
            >
              Open live page
              <ExternalLink className="size-3" />
            </a>
          ) : null}
        </div>
      ) : (
        <>
          {row.scheduledAt ? (
            <p className="text-muted-foreground text-sm">
              Scheduled for {formatBaeDateTime(row.scheduledAt)}
            </p>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor={`pack-schedule-${row.id}`} className="text-sm">
              {simple ? "When should it go live?" : "Publish datetime"}
            </Label>
            <Input
              id={`pack-schedule-${row.id}`}
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
            />
          </div>

          <Button
            disabled={!canSchedule || scheduling}
            className="h-11 w-full"
            onClick={() => void handleSchedule()}>
            {scheduling ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <>
                <CalendarIcon className="mr-2 size-4" />
                {row.scheduledAt ? "Change date" : "Set publish date"}
              </>
            )}
          </Button>
        </>
      )}

      {contentId ? (
        <Button variant="link" size="sm" className="h-auto px-0 text-sm" asChild>
          <Link href={`/dashboard/bae/content-queue?highlight=${encodeURIComponent(contentId)}`}>
            {simple ? "Edit article in Content" : "Edit draft in Content"}
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
