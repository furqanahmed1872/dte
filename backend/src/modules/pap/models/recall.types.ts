export type RecordingStatus =
  | 'pending'
  | 'scheduled'
  | 'live'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'skipped';

export type TranscriptSentence = {
  speakerName: string | null;
  text: string;
  startTime: number | null;
  endTime: number | null;
};

export type CalendlyBookingTranscriptEntity = {
  id: string;
  calendlyBookingId: string;
  recallRecordingId: string;
  sentences: TranscriptSentence[] | null;
  summary: string | null;
  fetchedAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type UpsertCalendlyBookingTranscriptInput = {
  calendlyBookingId: string;
  recallRecordingId: string;
  sentences: TranscriptSentence[];
  summary: string | null;
  fetchedAt: Date;
};

export type UpdateCalendlyBookingRecallInput = {
  meetingUrl?: string | null;
  recallBotId?: string | null;
  recallRecordingId?: string | null;
  recordingStatus?: RecordingStatus;
};
