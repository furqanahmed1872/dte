import { type CalendlyBookingEntity, type CalendlyBookingResponse } from '../models/calendly-booking.types';

export function toCalendlyBookingResponse(booking: CalendlyBookingEntity): CalendlyBookingResponse {
  return {
    id: booking.id,
    calendlyInviteeUri: booking.calendlyInviteeUri,
    calendlyEventUri: booking.calendlyEventUri,
    webhookEvent: booking.webhookEvent,
    inviteeName: booking.inviteeName,
    inviteeEmail: booking.inviteeEmail,
    inviteeTimezone: booking.inviteeTimezone,
    eventName: booking.eventName,
    startTime: booking.startTime?.toISOString() ?? null,
    endTime: booking.endTime?.toISOString() ?? null,
    inviteeStatus: booking.inviteeStatus,
    cancelUrl: booking.cancelUrl,
    rescheduleUrl: booking.rescheduleUrl,
    rescheduled: booking.rescheduled,
    questionsAndAnswers: booking.questionsAndAnswers,
    guests: booking.guests,
    meetingUrl: booking.meetingUrl,
    recallBotId: booking.recallBotId,
    recallRecordingId: booking.recallRecordingId,
    recordingStatus: booking.recordingStatus,
    transcript: booking.transcript
      ? {
          id: booking.transcript.id,
          recallRecordingId: booking.transcript.recallRecordingId,
          sentences: booking.transcript.sentences,
          summary: booking.transcript.summary,
          fetchedAt: booking.transcript.fetchedAt.toISOString(),
        }
      : null,
    createdAt: booking.createdAt.toISOString(),
    updatedAt: booking.updatedAt.toISOString(),
  };
}
