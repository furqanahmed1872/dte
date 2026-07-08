"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api/client";
import {
  countMeetingsByBucket,
  filterMeetings,
  sortMeetingsForDisplay
} from "@/lib/pap/meeting-status";
import { papMeetingsService } from "@/lib/pap/services/pap-meetings.service";
import type { Meeting, MeetingFilter } from "@/lib/pap/types/meetings.types";
import { MeetingDetailSheet } from "./meeting-detail-sheet";
import { MeetingsTable } from "./meetings-table";

export function MeetingsList() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const bookingIdFromUrl = searchParams.get("bookingId");

  const [filter, setFilter] = useState<MeetingFilter>("upcoming");
  const [allMeetings, setAllMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Meeting | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [nowTick, setNowTick] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await papMeetingsService.listMeetings();
      setAllMeetings(data);
      setSelected((current) => (current ? (data.find((m) => m.id === current.id) ?? null) : null));
    } catch (err) {
      setAllMeetings([]);
      toast.error(err instanceof ApiError ? err.message : "Failed to load meetings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const interval = window.setInterval(() => setNowTick((tick) => tick + 1), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!bookingIdFromUrl || loading) return;

    const meeting = allMeetings.find((row) => row.id === bookingIdFromUrl);
    if (meeting) {
      setSelected(meeting);
      setSheetOpen(true);
      return;
    }

    if (allMeetings.length > 0) {
      setSheetOpen(false);
      setSelected(null);
    }
  }, [bookingIdFromUrl, loading, allMeetings]);

  const counts = useMemo(
    () => countMeetingsByBucket(allMeetings),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allMeetings, nowTick]
  );

  const visibleMeetings = useMemo(() => {
    const filtered = filterMeetings(allMeetings, filter);
    return sortMeetingsForDisplay(filtered, filter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allMeetings, filter, nowTick]);

  function openMeeting(meeting: Meeting) {
    setSelected(meeting);
    setSheetOpen(true);
    router.replace(`/dashboard/pap/meetings?bookingId=${encodeURIComponent(meeting.id)}`, {
      scroll: false
    });
  }

  function handleSheetOpenChange(open: boolean) {
    setSheetOpen(open);
    if (!open) {
      setSelected(null);
      if (bookingIdFromUrl) {
        router.replace("/dashboard/pap/meetings", { scroll: false });
      }
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {counts.live > 0 ? (
          <Badge className="bg-red-600 text-white hover:bg-red-600">
            <span className="mr-1.5 inline-block size-1.5 animate-pulse rounded-full bg-white" />
            {counts.live} live now
          </Badge>
        ) : null}
        {counts.upcoming > 0 ? (
          <Badge variant="outline">{counts.upcoming} upcoming</Badge>
        ) : (
          <Badge variant="secondary">No upcoming meetings</Badge>
        )}
        {counts.withTranscript > 0 ? (
          <Badge>{counts.withTranscript} with transcript</Badge>
        ) : null}
        {counts.canceled > 0 ? (
          <Badge variant="destructive">{counts.canceled} canceled</Badge>
        ) : null}
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>All meetings</CardTitle>
            <CardDescription>
              Calendly consultations with recording status and transcripts. Open a row for intake
              answers and full transcript.
            </CardDescription>
          </div>
          <Tabs value={filter} onValueChange={(value) => setFilter(value as MeetingFilter)}>
            <TabsList>
              <TabsTrigger value="live">
                Live now
                {counts.live > 0 ? (
                  <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-red-600 px-1.5 text-xs font-semibold text-white">
                    <span className="inline-block size-1.5 animate-pulse rounded-full bg-white" />
                    {counts.live}
                  </span>
                ) : null}
              </TabsTrigger>
              <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
              <TabsTrigger value="past">Past</TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          <MeetingsTable
            meetings={visibleMeetings}
            filter={filter}
            isLoading={loading}
            onSelect={openMeeting}
          />
        </CardContent>
      </Card>

      <MeetingDetailSheet
        open={sheetOpen}
        onOpenChange={handleSheetOpenChange}
        meetingId={selected?.id ?? null}
        initialMeeting={selected}
      />
    </>
  );
}
