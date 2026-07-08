import { env } from '../../../config/env';
import { logger } from '../../../config/logger';
import { ValidationError } from '../../../errors/app-error';
import {
  extractMeetingUrlFromWebhookLocation,
} from '../lib/calendly.client';
import { RecallApiError } from '../lib/recall.client';
import {
  type CalendlyBookingEntity,
  type CalendlyGuest,
  type UpsertCalendlyBookingInput,
} from '../models/calendly-booking.types';
import {
  calendlyWebhookSchema,
  type CalendlyInviteePayload,
  type CalendlyWebhookPayload,
} from '../models/calendly-webhook.schema';
import { calendlyBookingRepository } from '../repositories/calendly-booking.repository';
import { verifyCalendlyWebhookSignature } from '../utils/calendly-signature';
import { calendlyRecallService } from './calendly-recall.service';

function parseOptionalDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

type CalendlyEventGuests = NonNullable<CalendlyInviteePayload['scheduled_event']>['event_guests'];

function mapGuests(guests: CalendlyEventGuests): CalendlyGuest[] | null {
  if (!guests || guests.length === 0) {
    return null;
  }

  const mapped: CalendlyGuest[] = [];
  for (const guest of guests) {
    const email = guest.email?.trim().toLowerCase();
    if (!email) {
      continue;
    }
    mapped.push({ email, name: guest.name?.trim() || null });
  }

  return mapped.length > 0 ? mapped : null;
}

function mapWebhookToBookingInput(
  webhook: CalendlyWebhookPayload,
  rawPayload: Record<string, string | number | boolean | null | object>,
): UpsertCalendlyBookingInput {
  const { payload } = webhook;
  const scheduledEvent = payload.scheduled_event;
  const inviteeStatus =
    webhook.event === 'invitee.canceled' ? 'canceled' : (payload.status ?? 'active');

  return {
    calendlyInviteeUri: payload.uri,
    calendlyEventUri: payload.event ?? scheduledEvent?.uri ?? null,
    webhookEvent: webhook.event,
    inviteeName: payload.name.trim(),
    inviteeEmail: payload.email.trim().toLowerCase(),
    inviteeTimezone: payload.timezone ?? null,
    eventName: scheduledEvent?.name ?? null,
    startTime: parseOptionalDate(scheduledEvent?.start_time),
    endTime: parseOptionalDate(scheduledEvent?.end_time),
    inviteeStatus,
    cancelUrl: payload.cancel_url ?? null,
    rescheduleUrl: payload.reschedule_url ?? null,
    rescheduled: payload.rescheduled ?? false,
    questionsAndAnswers:
      payload.questions_and_answers?.map((item) => ({
        question: item.question,
        answer: item.answer,
      })) ?? null,
    guests: mapGuests(scheduledEvent?.event_guests),
    rawPayload,
    meetingUrl: extractMeetingUrlFromWebhookLocation(scheduledEvent?.location),
  };
}

export class CalendlyWebhookService {
  constructor(
    private readonly repository = calendlyBookingRepository,
    private readonly recallService = calendlyRecallService,
  ) {}

  async handleWebhook(
    rawBody: Buffer,
    signatureHeader: string | undefined,
  ): Promise<CalendlyBookingEntity | null> {
    this.verifySignature(rawBody, signatureHeader);

    let parsedJson: Record<string, string | number | boolean | null | object>;
    try {
      parsedJson = JSON.parse(rawBody.toString('utf8')) as Record<
        string,
        string | number | boolean | null | object
      >;
    } catch {
      throw new ValidationError('Invalid JSON payload');
    }

    const parsedWebhook = calendlyWebhookSchema.safeParse(parsedJson);
    if (!parsedWebhook.success) {
      throw new ValidationError('Invalid Calendly webhook payload', parsedWebhook.error.flatten());
    }

    if (parsedWebhook.data.payload.tracking?.utm_source === 'ges') {
      logger.info('Calendly webhook skipped — GES pre-GES booking', {
        event: parsedWebhook.data.event,
        utmCampaign: parsedWebhook.data.payload.tracking?.utm_campaign ?? null,
      });
      return null;
    }

    const bookingInput = mapWebhookToBookingInput(parsedWebhook.data, parsedJson);
    let booking = await this.repository.upsertByInviteeUri(bookingInput);

    logger.info('Calendly booking stored', {
      id: booking.id,
      event: booking.webhookEvent,
      inviteeEmail: booking.inviteeEmail,
      startTime: booking.startTime?.toISOString() ?? null,
    });

    // Resolving Google Meet/Zoom links can require polling the Calendly API for up
    // to a couple of minutes, so schedule the bot in the background and respond to
    // the webhook immediately (Calendly retries the webhook if it responds slowly).
    this.scheduleBotInBackground(booking, parsedWebhook.data);

    return booking;
  }

  private scheduleBotInBackground(
    booking: CalendlyBookingEntity,
    webhook: CalendlyWebhookPayload,
  ): void {
    void this.recallService.scheduleBotForBooking(booking, webhook).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      const recallStatus = error instanceof RecallApiError ? error.status : undefined;
      const recallBody = error instanceof RecallApiError ? error.body : undefined;
      logger.error('Failed to schedule Recall bot for Calendly booking', {
        bookingId: booking.id,
        message,
        recallStatus,
        recallBody,
        meetingUrl: booking.meetingUrl,
        startTime: booking.startTime?.toISOString() ?? null,
      });
    });
  }

  private verifySignature(rawBody: Buffer, signatureHeader: string | undefined): void {
    const signingKey = env.CALENDLY_WEBHOOK_SIGNING_KEY;
    if (!signingKey) {
      return;
    }

    verifyCalendlyWebhookSignature(rawBody, signatureHeader, signingKey);
  }
}

export const calendlyWebhookService = new CalendlyWebhookService();
