"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarIcon,
  DownloadIcon,
  ExternalLinkIcon,
  Loader2,
  SparklesIcon,
  VideoIcon
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@/components/ui/sheet";
import {
  formatMeetingDateTime,
  formatTranscriptTimestamp,
  getDownloadTranscriptAction,
  getJoinMeetingAction,
  getRescheduleMeetingAction,
  isMeetingUpcoming,
  meetingDurationMinutes,
  meetingHasTranscript,
  meetingPrimaryStatus,
  recordingStatusLabel,
  recordingStatusVariant
} from "@/lib/pap/meeting-status";
import { downloadMeetingTranscriptPdf } from "@/lib/pap/meeting-transcript-pdf";
import { papMeetingsService } from "@/lib/pap/services/pap-meetings.service";
import type { Meeting, TranscriptSentence } from "@/lib/pap/types/meetings.types";
import { MeetingActionButton } from "./meeting-action-button";

type MeetingDetailSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meetingId: string | null;
  initialMeeting?: Meeting | null;
};

function SummaryMarkdown({ content }: { content: string }) {
  return (
    <div className="text-sm leading-relaxed">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
          ul: ({ children }) => (
            <ul className="mb-3 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-3 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
          h1: ({ children }) => <h3 className="mt-1 mb-2 text-sm font-semibold">{children}</h3>,
          h2: ({ children }) => <h3 className="mt-1 mb-2 text-sm font-semibold">{children}</h3>,
          h3: ({ children }) => <h4 className="mt-1 mb-1 text-sm font-semibold">{children}</h4>,
          a: ({ children, href }) => (
            <a href={href} target="_blank" rel="noreferrer" className="underline">
              {children}
            </a>
          )
        }}>
        {content}
      </ReactMarkdown>
    </div>
  );
}

function TranscriptEntry({ sentence }: { sentence: TranscriptSentence }) {
  const timestamp = formatTranscriptTimestamp(sentence.startTime);

  return (
    <div className="border-border/80 border-l-2 py-2 pl-4">
      <div className="text-muted-foreground mb-1 flex items-baseline gap-2 text-xs">
        {timestamp ? <span className="font-mono tabular-nums">{timestamp}</span> : null}
        <span className="font-medium">{sentence.speakerName ?? "Speaker"}</span>
      </div>
      <p className="text-sm leading-relaxed">{sentence.text}</p>
    </div>
  );
}

export function MeetingDetailSheet({
  open,
  onOpenChange,
  meetingId,
  initialMeeting = null
}: MeetingDetailSheetProps) {
  const [meeting, setMeeting] = useState<Meeting | null>(initialMeeting);
  const [loading, setLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [summarizing, setSummarizing] = useState(false);

  const load = useCallback(async () => {
    if (!meetingId || !open) return;
    setLoading(true);
    try {
      const data = await papMeetingsService.getMeeting(meetingId);
      setMeeting(data);
    } catch (err) {
      setMeeting(null);
      toast.error(err instanceof Error ? err.message : "Could not load meeting");
    } finally {
      setLoading(false);
    }
  }, [meetingId, open]);

  useEffect(() => {
    if (initialMeeting && initialMeeting.id === meetingId) {
      setMeeting(initialMeeting);
    }
  }, [initialMeeting, meetingId]);

  useEffect(() => {
    void load();
  }, [load]);

  const upcoming = meeting ? isMeetingUpcoming(meeting) : false;
  const duration = meeting ? meetingDurationMinutes(meeting) : null;
  const sentences = meeting?.transcript?.sentences ?? [];
  const hasTranscript = meeting ? meetingHasTranscript(meeting) : false;
  const primaryStatus = meeting ? meetingPrimaryStatus(meeting) : null;

  const joinAction = meeting ? getJoinMeetingAction(meeting) : { enabled: false, reason: null };
  const rescheduleAction = meeting
    ? getRescheduleMeetingAction(meeting)
    : { enabled: false, reason: null };
  const downloadAction = meeting
    ? getDownloadTranscriptAction(meeting, downloadingPdf)
    : { enabled: false, reason: null };

  async function handleDownloadTranscript() {
    if (!meeting || !downloadAction.enabled) return;
    setDownloadingPdf(true);
    try {
      await downloadMeetingTranscriptPdf(meeting);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not download transcript");
    } finally {
      setDownloadingPdf(false);
    }
  }

  async function handleRegenerateSummary() {
    if (!meeting || summarizing) return;
    setSummarizing(true);
    try {
      const updated = await papMeetingsService.regenerateSummary(meeting.id);
      setMeeting(updated);
      toast.success("Summary generated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate summary");
    } finally {
      setSummarizing(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col overflow-hidden sm:max-w-lg">
        {loading && !meeting ? (
          <div className="text-muted-foreground flex items-center gap-2 p-6 text-sm">
            <Loader2 className="size-4 animate-spin" />
            Loading meeting…
          </div>
        ) : meeting ? (
          <>
            <SheetHeader className="shrink-0 border-b pb-4">
              <div className="flex flex-wrap gap-2 pr-8">
                {primaryStatus ? (
                  <Badge variant={primaryStatus.variant}>{primaryStatus.label}</Badge>
                ) : null}
                <Badge variant={recordingStatusVariant(meeting.recordingStatus)}>
                  {recordingStatusLabel(meeting.recordingStatus)}
                </Badge>
              </div>
              <SheetTitle className="text-foreground text-left text-base leading-snug">
                {meeting.eventName ?? "Consultation"}
              </SheetTitle>
              <SheetDescription className="text-left">
                {meeting.inviteeName} · {formatMeetingDateTime(meeting.startTime, meeting.inviteeTimezone)}
              </SheetDescription>
            </SheetHeader>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              <Tabs defaultValue="details" className="gap-4">
                <TabsList className="w-full">
                  <TabsTrigger value="details" className="flex-1">
                    Details
                  </TabsTrigger>
                  <TabsTrigger value="intake" className="flex-1">
                    Intake
                  </TabsTrigger>
                  <TabsTrigger value="summary" className="flex-1">
                    Summary
                  </TabsTrigger>
                  <TabsTrigger value="transcript" className="flex-1">
                    Transcript
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="details" className="space-y-6">
                  <div className="flex flex-wrap gap-2">
                    <MeetingActionButton
                      label="Join meeting"
                      icon={VideoIcon}
                      action={joinAction}
                      href={meeting.meetingUrl ?? undefined}
                      variant={upcoming && joinAction.enabled ? "default" : "outline"}
                      trailing={
                        joinAction.enabled ? (
                          <ExternalLinkIcon className="size-3.5 opacity-70" />
                        ) : undefined
                      }
                    />
                    <MeetingActionButton
                      label="Reschedule"
                      icon={CalendarIcon}
                      action={rescheduleAction}
                      href={meeting.rescheduleUrl ?? undefined}
                    />
                  </div>

                  <section className="space-y-3">
                    <h3 className="text-sm font-medium">Schedule</h3>
                    <dl className="space-y-3 text-sm">
                      <div>
                        <dt className="text-muted-foreground">Start</dt>
                        <dd className="mt-0.5">
                          {formatMeetingDateTime(meeting.startTime, meeting.inviteeTimezone)}
                        </dd>
                      </div>
                      {meeting.endTime ? (
                        <div>
                          <dt className="text-muted-foreground">End</dt>
                          <dd className="mt-0.5">
                            {formatMeetingDateTime(meeting.endTime, meeting.inviteeTimezone)}
                            {duration ? ` (${duration} min)` : ""}
                          </dd>
                        </div>
                      ) : null}
                      <div>
                        <dt className="text-muted-foreground">Timezone</dt>
                        <dd className="mt-0.5">{meeting.inviteeTimezone ?? "—"}</dd>
                      </div>
                    </dl>
                  </section>

                  <Separator />

                  <section className="space-y-3">
                    <h3 className="text-sm font-medium">Invitee</h3>
                    <dl className="space-y-3 text-sm">
                      <div>
                        <dt className="text-muted-foreground">Name</dt>
                        <dd className="mt-0.5">{meeting.inviteeName}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Email</dt>
                        <dd className="mt-0.5 break-all">
                          <a href={`mailto:${meeting.inviteeEmail}`} className="hover:underline">
                            {meeting.inviteeEmail}
                          </a>
                        </dd>
                      </div>
                      {meeting.guests?.length ? (
                        <div>
                          <dt className="text-muted-foreground">
                            Guests ({meeting.guests.length})
                          </dt>
                          <dd className="mt-0.5 space-y-1">
                            {meeting.guests.map((guest) => (
                              <div key={guest.email} className="break-all">
                                <a
                                  href={`mailto:${guest.email}`}
                                  className="hover:underline">
                                  {guest.name ? `${guest.name} · ${guest.email}` : guest.email}
                                </a>
                              </div>
                            ))}
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                  </section>

                  <Separator />

                  <section className="space-y-3">
                    <h3 className="text-sm font-medium">Recording</h3>
                    <dl className="space-y-3 text-sm">
                      <div>
                        <dt className="text-muted-foreground">Status</dt>
                        <dd className="mt-0.5">{recordingStatusLabel(meeting.recordingStatus)}</dd>
                      </div>
                      {meeting.recallRecordingId || meeting.recallBotId ? (
                        <div>
                          <dt className="text-muted-foreground">Recall ID</dt>
                          <dd className="mt-0.5 break-all font-mono text-xs">
                            {meeting.recallRecordingId ?? meeting.recallBotId}
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                  </section>
                </TabsContent>

                <TabsContent value="intake" className="space-y-4">
                  {meeting.questionsAndAnswers?.length ? (
                    meeting.questionsAndAnswers.map((qa) => (
                      <div key={`${qa.question}-${qa.answer}`} className="space-y-1.5">
                        <p className="text-muted-foreground text-xs font-medium">{qa.question}</p>
                        <p className="text-sm leading-relaxed">{qa.answer}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-muted-foreground text-sm">No intake responses for this booking.</p>
                  )}
                </TabsContent>

                <TabsContent value="summary" className="space-y-4">
                  {hasTranscript ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium">AI meeting summary</p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={summarizing}
                          onClick={() => void handleRegenerateSummary()}>
                          {summarizing ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <SparklesIcon className="size-4" />
                          )}
                          {meeting.transcript?.summary ? "Regenerate" : "Generate"}
                        </Button>
                      </div>

                      {meeting.transcript?.summary ? (
                        <div className="bg-muted/40 rounded-lg border p-4">
                          <SummaryMarkdown content={meeting.transcript.summary} />
                        </div>
                      ) : (
                        <p className="text-muted-foreground rounded-lg border border-dashed px-4 py-8 text-center text-sm">
                          {summarizing
                            ? "Generating summary…"
                            : "No summary yet. Generate an AI summary of this meeting."}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-muted-foreground rounded-lg border border-dashed px-4 py-8 text-center text-sm">
                      A summary can be generated once a transcript is available.
                    </p>
                  )}
                </TabsContent>

                <TabsContent value="transcript" className="space-y-4">
                  <div className="flex justify-end">
                    <MeetingActionButton
                      label="Download PDF"
                      icon={DownloadIcon}
                      action={downloadAction}
                      loading={downloadingPdf}
                      onClick={() => void handleDownloadTranscript()}
                    />
                  </div>

                  {hasTranscript ? (
                    <div className="space-y-1">
                      {sentences.map((sentence, index) => (
                        <TranscriptEntry key={`${sentence.startTime}-${index}`} sentence={sentence} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground rounded-lg border border-dashed px-4 py-8 text-center text-sm">
                      {downloadAction.reason ?? "No transcript available."}
                    </p>
                  )}

                  {meeting.transcript?.fetchedAt ? (
                    <p className="text-muted-foreground text-xs">
                      Fetched {formatMeetingDateTime(meeting.transcript.fetchedAt)}
                    </p>
                  ) : null}
                </TabsContent>
              </Tabs>
            </div>

            <SheetFooter className="shrink-0 flex-row gap-2 border-t px-4 py-4">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <MeetingActionButton
                label="Download PDF"
                icon={DownloadIcon}
                action={downloadAction}
                loading={downloadingPdf}
                onClick={() => void handleDownloadTranscript()}
              />
            </SheetFooter>
          </>
        ) : (
          <p className="text-muted-foreground p-6 text-sm">Meeting not found.</p>
        )}
      </SheetContent>
    </Sheet>
  );
}
