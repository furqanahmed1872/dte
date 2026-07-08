export type RecordingStatus =
  | "pending"
  | "scheduled"
  | "live"
  | "processing"
  | "completed"
  | "failed"
  | "skipped";

export type MeetingFilter = "all" | "live" | "upcoming" | "past";

export type TranscriptSentence = {
  speakerName: string | null;
  text: string;
  startTime: number | null;
  endTime: number | null;
};

export type MeetingTranscript = {
  id: string;
  recallRecordingId: string;
  sentences: TranscriptSentence[] | null;
  summary: string | null;
  fetchedAt: string;
};

export type MeetingQuestionAnswer = {
  question: string;
  answer: string;
};

export type MeetingGuest = {
  email: string;
  name: string | null;
};

export type Meeting = {
  id: string;
  calendlyInviteeUri: string;
  calendlyEventUri: string | null;
  webhookEvent: string;
  inviteeName: string;
  inviteeEmail: string;
  inviteeTimezone: string | null;
  eventName: string | null;
  startTime: string | null;
  endTime: string | null;
  inviteeStatus: string;
  cancelUrl: string | null;
  rescheduleUrl: string | null;
  rescheduled: boolean;
  questionsAndAnswers: MeetingQuestionAnswer[] | null;
  guests: MeetingGuest[] | null;
  meetingUrl: string | null;
  recallBotId: string | null;
  recallRecordingId: string | null;
  recordingStatus: RecordingStatus;
  transcript: MeetingTranscript | null;
  createdAt: string;
  updatedAt: string;
};

export type MeetingListResponse = {
  success: boolean;
  data: Meeting[];
};

export type MeetingDetailResponse = {
  success: boolean;
  data: Meeting;
};
