import {
  type CalendlyBookingTranscriptEntity,
  type RecordingStatus,
} from './recall.types';

export type CalendlyBookingEntity = {
  id: string;
  calendlyInviteeUri: string;
  calendlyEventUri: string | null;
  webhookEvent: string;
  inviteeName: string;
  inviteeEmail: string;
  inviteeTimezone: string | null;
  eventName: string | null;
  startTime: Date | null;
  endTime: Date | null;
  inviteeStatus: string;
  cancelUrl: string | null;
  rescheduleUrl: string | null;
  rescheduled: boolean;
  questionsAndAnswers: CalendlyQuestionAnswer[] | null;
  guests: CalendlyGuest[] | null;
  meetingUrl: string | null;
  recallBotId: string | null;
  recallRecordingId: string | null;
  recordingStatus: RecordingStatus;
  transcript: CalendlyBookingTranscriptEntity | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CalendlyQuestionAnswer = {
  question: string;
  answer: string;
};

export type CalendlyGuest = {
  email: string;
  name: string | null;
};

export type CalendlyBookingResponse = {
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
  questionsAndAnswers: CalendlyQuestionAnswer[] | null;
  guests: CalendlyGuest[] | null;
  meetingUrl: string | null;
  recallBotId: string | null;
  recallRecordingId: string | null;
  recordingStatus: RecordingStatus;
  transcript: CalendlyBookingTranscriptResponse | null;
  createdAt: string;
  updatedAt: string;
};

export type CalendlyBookingTranscriptResponse = {
  id: string;
  recallRecordingId: string;
  sentences: CalendlyBookingTranscriptEntity['sentences'];
  summary: string | null;
  fetchedAt: string;
};

export type UpsertCalendlyBookingInput = {
  calendlyInviteeUri: string;
  calendlyEventUri: string | null;
  webhookEvent: string;
  inviteeName: string;
  inviteeEmail: string;
  inviteeTimezone: string | null;
  eventName: string | null;
  startTime: Date | null;
  endTime: Date | null;
  inviteeStatus: string;
  cancelUrl: string | null;
  rescheduleUrl: string | null;
  rescheduled: boolean;
  questionsAndAnswers: CalendlyQuestionAnswer[] | null;
  guests: CalendlyGuest[] | null;
  rawPayload: Record<string, string | number | boolean | null | object>;
  meetingUrl?: string | null;
};
