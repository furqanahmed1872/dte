import type { Meeting, MeetingFilter, RecordingStatus } from "@/lib/pap/types/meetings.types";

export function isMeetingCanceled(meeting: Meeting): boolean {
  return meeting.inviteeStatus === "canceled";
}

export function isMeetingUpcoming(meeting: Meeting, now = Date.now()): boolean {
  if (isMeetingCanceled(meeting)) return false;
  if (!meeting.startTime) return false;
  return new Date(meeting.startTime).getTime() > now;
}

export function isMeetingPast(meeting: Meeting, now = Date.now()): boolean {
  if (isMeetingCanceled(meeting)) return true;
  const end = meeting.endTime ?? meeting.startTime;
  if (!end) return false;
  return new Date(end).getTime() <= now;
}

/** Fallback window (ms) used to treat a meeting as live when no end time is known. */
const LIVE_FALLBACK_WINDOW_MS = 2 * 60 * 60 * 1000;

export function isMeetingLive(meeting: Meeting, now = Date.now()): boolean {
  if (isMeetingCanceled(meeting)) return false;
  if (!meeting.startTime) return false;
  const start = new Date(meeting.startTime).getTime();
  if (Number.isNaN(start) || start > now) return false;
  const end = meeting.endTime
    ? new Date(meeting.endTime).getTime()
    : start + LIVE_FALLBACK_WINDOW_MS;
  return now <= end;
}

export function filterMeetings(meetings: Meeting[], filter: MeetingFilter): Meeting[] {
  const now = Date.now();
  if (filter === "live") {
    return meetings.filter((m) => isMeetingLive(m, now));
  }
  if (filter === "upcoming") {
    return meetings.filter((m) => isMeetingUpcoming(m, now));
  }
  if (filter === "past") {
    return meetings.filter((m) => isMeetingPast(m, now) || isMeetingCanceled(m));
  }
  return meetings;
}

export function sortMeetingsForDisplay(meetings: Meeting[], filter: MeetingFilter): Meeting[] {
  const sorted = [...meetings];
  sorted.sort((a, b) => {
    const aTime = new Date(a.startTime ?? a.createdAt).getTime();
    const bTime = new Date(b.startTime ?? b.createdAt).getTime();
    return filter === "upcoming" || filter === "live" ? aTime - bTime : bTime - aTime;
  });
  return sorted;
}

export function meetingDurationMinutes(meeting: Meeting): number | null {
  if (!meeting.startTime || !meeting.endTime) return null;
  const ms = new Date(meeting.endTime).getTime() - new Date(meeting.startTime).getTime();
  if (ms <= 0) return null;
  return Math.round(ms / 60_000);
}

export function formatMeetingDateTime(value: string | null, timezone?: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: timezone ? "short" : undefined,
    ...(timezone ? { timeZone: timezone } : {})
  });
}

export function formatMeetingScheduleShort(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

export function formatMeetingTimeOnly(meeting: Meeting): string {
  if (!meeting.startTime) return "—";
  const start = new Date(meeting.startTime);
  const end = meeting.endTime ? new Date(meeting.endTime) : null;
  const startTime = start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const endTime = end?.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return endTime ? `${startTime} – ${endTime}` : startTime;
}

export function recordingStatusShort(status: RecordingStatus): string {
  const labels: Record<RecordingStatus, string> = {
    pending: "Pending",
    scheduled: "Scheduled",
    live: "Live",
    processing: "Processing",
    completed: "Ready",
    failed: "Failed",
    skipped: "Skipped"
  };
  return labels[status];
}

export function meetingHasTranscript(meeting: Meeting): boolean {
  return (meeting.transcript?.sentences?.length ?? 0) > 0;
}

export function meetingPrimaryStatus(meeting: Meeting): {
  label: string;
  variant: "default" | "secondary" | "destructive" | "outline";
} {
  if (isMeetingCanceled(meeting)) {
    return { label: "Canceled", variant: "destructive" };
  }
  if (isMeetingUpcoming(meeting)) {
    return { label: "Scheduled", variant: "default" };
  }
  return { label: "Completed", variant: "secondary" };
}

export function formatMeetingTimeRange(meeting: Meeting): string {
  if (!meeting.startTime) return "Time TBD";
  const start = new Date(meeting.startTime);
  const end = meeting.endTime ? new Date(meeting.endTime) : null;
  const datePart = start.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
  const startTime = start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const endTime = end?.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return endTime ? `${datePart} · ${startTime} – ${endTime}` : `${datePart} · ${startTime}`;
}

export function formatTranscriptTimestamp(seconds: number | null): string {
  if (seconds == null || Number.isNaN(seconds)) return "";
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function inviteeStatusLabel(status: string): string {
  if (status === "canceled") return "Canceled";
  if (status === "active") return "Confirmed";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function inviteeStatusVariant(
  status: string
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "canceled") return "destructive";
  if (status === "active") return "default";
  return "outline";
}

export function recordingStatusLabel(status: RecordingStatus): string {
  const labels: Record<RecordingStatus, string> = {
    pending: "Recording pending",
    scheduled: "Bot scheduled",
    live: "Recording live",
    processing: "Processing transcript",
    completed: "Transcript ready",
    failed: "Recording failed",
    skipped: "Recording skipped"
  };
  return labels[status];
}

export function recordingStatusVariant(
  status: RecordingStatus
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "completed") return "default";
  if (status === "failed") return "destructive";
  if (status === "live" || status === "processing") return "secondary";
  return "outline";
}

export function countMeetingsByBucket(meetings: Meeting[]) {
  const now = Date.now();
  return {
    live: meetings.filter((m) => isMeetingLive(m, now)).length,
    upcoming: meetings.filter((m) => isMeetingUpcoming(m, now)).length,
    past: meetings.filter((m) => isMeetingPast(m, now) && !isMeetingCanceled(m)).length,
    canceled: meetings.filter((m) => isMeetingCanceled(m)).length,
    withTranscript: meetings.filter((m) => (m.transcript?.sentences?.length ?? 0) > 0).length
  };
}

export type MeetingActionState = {
  enabled: boolean;
  reason: string | null;
};

export function getJoinMeetingAction(meeting: Meeting): MeetingActionState {
  if (isMeetingCanceled(meeting)) {
    return { enabled: false, reason: "This meeting was canceled." };
  }
  if (!meeting.meetingUrl) {
    return { enabled: false, reason: "No meeting link was provided for this booking." };
  }
  if (!isMeetingUpcoming(meeting) && !isMeetingLive(meeting)) {
    return { enabled: false, reason: "This meeting has already ended." };
  }
  return { enabled: true, reason: null };
}

export function getRescheduleMeetingAction(meeting: Meeting): MeetingActionState {
  if (isMeetingCanceled(meeting)) {
    return { enabled: false, reason: "Canceled meetings cannot be rescheduled." };
  }
  if (!meeting.rescheduleUrl) {
    return { enabled: false, reason: "No reschedule link is available for this booking." };
  }
  if (!isMeetingUpcoming(meeting)) {
    return {
      enabled: false,
      reason: "This event is in the past and can no longer be rescheduled."
    };
  }
  return { enabled: true, reason: null };
}

export function getDownloadTranscriptAction(
  meeting: Meeting,
  downloading = false
): MeetingActionState {
  if (downloading) {
    return { enabled: false, reason: "Preparing PDF download…" };
  }
  if (meeting.recordingStatus === "processing") {
    return { enabled: false, reason: "Transcript is still being processed." };
  }
  if (!meetingHasTranscript(meeting)) {
    if (isMeetingUpcoming(meeting)) {
      return {
        enabled: false,
        reason: "Transcript will be available after the meeting is recorded."
      };
    }
    return { enabled: false, reason: "No transcript is available for this meeting." };
  }
  return { enabled: true, reason: null };
}
