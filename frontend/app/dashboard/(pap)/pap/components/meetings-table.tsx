"use client";

import * as React from "react";
import { DownloadIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { DashboardTableBodySkeletonRows } from "@/components/ui/dashboard-loading";
import {
  formatMeetingScheduleShort,
  formatMeetingTimeOnly,
  meetingDurationMinutes,
  meetingHasTranscript,
  meetingPrimaryStatus,
  recordingStatusShort,
  recordingStatusVariant
} from "@/lib/pap/meeting-status";
import { downloadMeetingTranscriptPdf } from "@/lib/pap/meeting-transcript-pdf";
import type { Meeting, MeetingFilter } from "@/lib/pap/types/meetings.types";

function initialsOf(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

type MeetingsTableProps = {
  meetings: Meeting[];
  filter: MeetingFilter;
  isLoading?: boolean;
  onSelect?: (meeting: Meeting) => void;
};

export function MeetingsTable({ meetings, filter, isLoading, onSelect }: MeetingsTableProps) {
  const [search, setSearch] = React.useState("");
  const [downloadingId, setDownloadingId] = React.useState<string | null>(null);

  async function handleDownloadTranscript(meeting: Meeting) {
    setDownloadingId(meeting.id);
    try {
      await downloadMeetingTranscriptPdf(meeting);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not download transcript");
    } finally {
      setDownloadingId(null);
    }
  }

  const filtered = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return meetings;
    return meetings.filter((meeting) =>
      [
        meeting.inviteeName,
        meeting.inviteeEmail,
        meeting.eventName,
        meeting.inviteeTimezone,
        meeting.recordingStatus,
        meeting.inviteeStatus
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [meetings, search]);

  const emptyMessage =
    filter === "live"
      ? "No meetings are running right now."
      : filter === "upcoming"
        ? "No upcoming meetings scheduled."
        : filter === "past"
          ? "No past meetings on record."
          : "No meetings found.";

  return (
    <div className="space-y-4">
      <Input
        placeholder="Search invitee, event, or email…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-md"
      />

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Invitee</TableHead>
              <TableHead>Event</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Recording</TableHead>
              <TableHead>Transcript</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <DashboardTableBodySkeletonRows rows={5} columns={6} />
            ) : filtered.length ? (
              filtered.map((meeting) => {
                const status = meetingPrimaryStatus(meeting);
                const duration = meetingDurationMinutes(meeting);
                const hasTranscript = meetingHasTranscript(meeting);

                return (
                  <TableRow
                    key={meeting.id}
                    className={onSelect ? "hover:bg-muted/50 cursor-pointer" : undefined}
                    onClick={() => onSelect?.(meeting)}
                    onKeyDown={(event) => {
                      if (!onSelect) return;
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelect(meeting);
                      }
                    }}
                    tabIndex={onSelect ? 0 : undefined}
                    role={onSelect ? "button" : undefined}
                    aria-label={onSelect ? `View meeting with ${meeting.inviteeName}` : undefined}>
                    <TableCell className="whitespace-nowrap">
                      <div className="text-sm font-medium">
                        {formatMeetingScheduleShort(meeting.startTime)}
                      </div>
                      <div className="text-muted-foreground text-xs">
                        {formatMeetingTimeOnly(meeting)}
                        {duration ? ` · ${duration} min` : ""}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-9">
                          <AvatarFallback className="text-xs">
                            {initialsOf(meeting.inviteeName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="max-w-[12rem] truncate font-medium">
                            {meeting.inviteeName}
                          </div>
                          <div className="text-muted-foreground max-w-[12rem] truncate text-xs">
                            {meeting.inviteeEmail}
                          </div>
                          {meeting.guests?.length ? (
                            <div className="text-muted-foreground text-xs">
                              +{meeting.guests.length} guest
                              {meeting.guests.length === 1 ? "" : "s"}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-[14rem] truncate text-sm">
                        {meeting.eventName ?? "Consultation"}
                      </div>
                      {meeting.rescheduled ? (
                        <div className="text-muted-foreground text-xs">Rescheduled</div>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={recordingStatusVariant(meeting.recordingStatus)}>
                        {recordingStatusShort(meeting.recordingStatus)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {hasTranscript ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8"
                          disabled={downloadingId === meeting.id}
                          onClick={(event) => {
                            event.stopPropagation();
                            void handleDownloadTranscript(meeting);
                          }}>
                          {downloadingId === meeting.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <DownloadIcon className="size-3.5" />
                          )}
                          PDF
                        </Button>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground h-24 text-center text-sm">
                  {search.trim() ? "No meetings match your search." : emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="text-muted-foreground text-sm">
        {filtered.length} meeting{filtered.length === 1 ? "" : "s"}
        {onSelect ? ". Click a row to view details and transcript." : "."}
      </div>
    </div>
  );
}
