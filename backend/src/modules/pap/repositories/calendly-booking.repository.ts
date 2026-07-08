import { Prisma } from '@prisma/client';
import { prisma } from '../../../lib/prisma';
import {
  type CalendlyBookingEntity,
  type CalendlyGuest,
  type CalendlyQuestionAnswer,
  type UpsertCalendlyBookingInput,
} from '../models/calendly-booking.types';
import {
  type CalendlyBookingTranscriptEntity,
  type RecordingStatus,
  type TranscriptSentence,
  type UpdateCalendlyBookingRecallInput,
  type UpsertCalendlyBookingTranscriptInput,
} from '../models/recall.types';

const calendlyBookingSelect = {
  id: true,
  calendlyInviteeUri: true,
  calendlyEventUri: true,
  webhookEvent: true,
  inviteeName: true,
  inviteeEmail: true,
  inviteeTimezone: true,
  eventName: true,
  startTime: true,
  endTime: true,
  inviteeStatus: true,
  cancelUrl: true,
  rescheduleUrl: true,
  rescheduled: true,
  questionsAndAnswers: true,
  guests: true,
  meetingUrl: true,
  recallBotId: true,
  recallRecordingId: true,
  recordingStatus: true,
  createdAt: true,
  updatedAt: true,
  transcript: {
    select: {
      id: true,
      calendlyBookingId: true,
      recallRecordingId: true,
      sentences: true,
      summary: true,
      fetchedAt: true,
      createdAt: true,
      updatedAt: true,
    },
  },
} satisfies Prisma.CalendlyBookingSelect;

type CalendlyBookingRecord = Prisma.CalendlyBookingGetPayload<{ select: typeof calendlyBookingSelect }>;

export class CalendlyBookingRepository {
  async findAll(): Promise<CalendlyBookingEntity[]> {
    const rows = await prisma.calendlyBooking.findMany({
      select: calendlyBookingSelect,
      orderBy: { startTime: 'desc' },
    });
    return rows.map(toEntity);
  }

  async findById(id: string): Promise<CalendlyBookingEntity | null> {
    const row = await prisma.calendlyBooking.findUnique({
      where: { id },
      select: calendlyBookingSelect,
    });
    return row ? toEntity(row) : null;
  }

  async findByRecallBotId(recallBotId: string): Promise<CalendlyBookingEntity | null> {
    const row = await prisma.calendlyBooking.findFirst({
      where: { recallBotId },
      select: calendlyBookingSelect,
    });
    return row ? toEntity(row) : null;
  }

  async upsertByInviteeUri(input: UpsertCalendlyBookingInput): Promise<CalendlyBookingEntity> {
    const row = await prisma.calendlyBooking.upsert({
      where: { calendlyInviteeUri: input.calendlyInviteeUri },
      create: {
        calendlyInviteeUri: input.calendlyInviteeUri,
        calendlyEventUri: input.calendlyEventUri,
        webhookEvent: input.webhookEvent,
        inviteeName: input.inviteeName,
        inviteeEmail: input.inviteeEmail,
        inviteeTimezone: input.inviteeTimezone,
        eventName: input.eventName,
        startTime: input.startTime,
        endTime: input.endTime,
        inviteeStatus: input.inviteeStatus,
        cancelUrl: input.cancelUrl,
        rescheduleUrl: input.rescheduleUrl,
        rescheduled: input.rescheduled,
        questionsAndAnswers: input.questionsAndAnswers ?? Prisma.JsonNull,
        guests: input.guests ?? Prisma.JsonNull,
        rawPayload: input.rawPayload as Prisma.InputJsonValue,
        meetingUrl: input.meetingUrl ?? null,
      },
      update: {
        calendlyEventUri: input.calendlyEventUri,
        webhookEvent: input.webhookEvent,
        inviteeName: input.inviteeName,
        inviteeEmail: input.inviteeEmail,
        inviteeTimezone: input.inviteeTimezone,
        eventName: input.eventName,
        startTime: input.startTime,
        endTime: input.endTime,
        inviteeStatus: input.inviteeStatus,
        cancelUrl: input.cancelUrl,
        rescheduleUrl: input.rescheduleUrl,
        rescheduled: input.rescheduled,
        questionsAndAnswers: input.questionsAndAnswers ?? Prisma.JsonNull,
        guests: input.guests ?? Prisma.JsonNull,
        rawPayload: input.rawPayload as Prisma.InputJsonValue,
        ...(input.meetingUrl !== undefined ? { meetingUrl: input.meetingUrl } : {}),
      },
      select: calendlyBookingSelect,
    });

    return toEntity(row);
  }

  async updateRecallFields(id: string, input: UpdateCalendlyBookingRecallInput): Promise<CalendlyBookingEntity> {
    const row = await prisma.calendlyBooking.update({
      where: { id },
      data: {
        ...(input.meetingUrl !== undefined ? { meetingUrl: input.meetingUrl } : {}),
        ...(input.recallBotId !== undefined ? { recallBotId: input.recallBotId } : {}),
        ...(input.recallRecordingId !== undefined ? { recallRecordingId: input.recallRecordingId } : {}),
        ...(input.recordingStatus !== undefined ? { recordingStatus: input.recordingStatus } : {}),
      },
      select: calendlyBookingSelect,
    });

    return toEntity(row);
  }

  async upsertTranscript(input: UpsertCalendlyBookingTranscriptInput): Promise<CalendlyBookingTranscriptEntity> {
    const row = await prisma.calendlyBookingTranscript.upsert({
      where: { calendlyBookingId: input.calendlyBookingId },
      create: {
        calendlyBookingId: input.calendlyBookingId,
        recallRecordingId: input.recallRecordingId,
        sentences: input.sentences as Prisma.InputJsonValue,
        summary: input.summary,
        fetchedAt: input.fetchedAt,
      },
      update: {
        recallRecordingId: input.recallRecordingId,
        sentences: input.sentences as Prisma.InputJsonValue,
        summary: input.summary,
        fetchedAt: input.fetchedAt,
      },
    });

    return {
      ...row,
      sentences: parseSentences(row.sentences),
    };
  }

  async updateTranscriptSummary(
    calendlyBookingId: string,
    summary: string | null,
  ): Promise<CalendlyBookingTranscriptEntity> {
    const row = await prisma.calendlyBookingTranscript.update({
      where: { calendlyBookingId },
      data: { summary },
    });

    return {
      ...row,
      sentences: parseSentences(row.sentences),
    };
  }
}

function toEntity(row: CalendlyBookingRecord): CalendlyBookingEntity {
  return {
    ...row,
    recordingStatus: row.recordingStatus as RecordingStatus,
    questionsAndAnswers: parseQuestionsAndAnswers(row.questionsAndAnswers),
    guests: parseGuests(row.guests),
    transcript: row.transcript
      ? {
          ...row.transcript,
          sentences: parseSentences(row.transcript.sentences),
        }
      : null,
  };
}

function parseQuestionsAndAnswers(value: Prisma.JsonValue): CalendlyQuestionAnswer[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const items: CalendlyQuestionAnswer[] = [];

  for (const entry of value) {
    if (
      typeof entry === 'object' &&
      entry !== null &&
      'question' in entry &&
      'answer' in entry &&
      typeof entry.question === 'string' &&
      typeof entry.answer === 'string'
    ) {
      items.push({ question: entry.question, answer: entry.answer });
    }
  }

  return items.length > 0 ? items : null;
}

function parseGuests(value: Prisma.JsonValue): CalendlyGuest[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const items: CalendlyGuest[] = [];

  for (const entry of value) {
    if (
      typeof entry === 'object' &&
      entry !== null &&
      'email' in entry &&
      typeof entry.email === 'string'
    ) {
      items.push({
        email: entry.email,
        name:
          'name' in entry && typeof entry.name === 'string' && entry.name.length > 0
            ? entry.name
            : null,
      });
    }
  }

  return items.length > 0 ? items : null;
}

function parseSentences(value: Prisma.JsonValue): TranscriptSentence[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const items: TranscriptSentence[] = [];

  for (const entry of value) {
    if (
      typeof entry === 'object' &&
      entry !== null &&
      'text' in entry &&
      typeof entry.text === 'string'
    ) {
      items.push({
        speakerName:
          'speakerName' in entry && (entry.speakerName === null || typeof entry.speakerName === 'string')
            ? entry.speakerName
            : null,
        text: entry.text,
        startTime:
          'startTime' in entry && (entry.startTime === null || typeof entry.startTime === 'number')
            ? entry.startTime
            : null,
        endTime:
          'endTime' in entry && (entry.endTime === null || typeof entry.endTime === 'number')
            ? entry.endTime
            : null,
      });
    }
  }

  return items.length > 0 ? items : null;
}

export const calendlyBookingRepository = new CalendlyBookingRepository();
