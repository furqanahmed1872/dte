import { logger } from '../../../config/logger';
import {
  getRawJoinUrlFromLocation,
  isSupportedMeetingUrl,
  resolveConferenceUrl,
} from '../lib/calendly.client';
import {
  createRecallBot,
  fetchRecallTranscriptData,
  getLatestRecallStatusCode,
  getRecallBot,
  getRecallRecording,
  isRecallConfigured,
} from '../lib/recall.client';
import { type CalendlyBookingEntity } from '../models/calendly-booking.types';
import { type CalendlyWebhookPayload } from '../models/calendly-webhook.schema';
import { type TranscriptSentence } from '../models/recall.types';
import { calendlyBookingRepository } from '../repositories/calendly-booking.repository';
import { generateMeetingSummary } from './meeting-summary.service';

export class CalendlyRecallService {
  constructor(private readonly repository = calendlyBookingRepository) {}

  async scheduleBotForBooking(
    booking: CalendlyBookingEntity,
    webhook: CalendlyWebhookPayload,
  ): Promise<CalendlyBookingEntity> {
    if (webhook.event !== 'invitee.created' || booking.inviteeStatus === 'canceled') {
      return booking;
    }

    if (booking.recallBotId) {
      logger.info('Recall bot already scheduled for booking', {
        bookingId: booking.id,
        recallBotId: booking.recallBotId,
      });
      return booking;
    }

    if (!isRecallConfigured()) {
      logger.warn('Recall.ai is not configured — skipping bot dispatch', { bookingId: booking.id });
      return this.repository.updateRecallFields(booking.id, { recordingStatus: 'skipped' });
    }

    const meetingUrl = await this.resolveMeetingUrl(booking, webhook);
    if (!meetingUrl) {
      logger.warn('No meeting URL found for Calendly booking — skipping Recall bot', {
        bookingId: booking.id,
        calendlyEventUri: booking.calendlyEventUri,
      });
      return this.repository.updateRecallFields(booking.id, { recordingStatus: 'skipped' });
    }

    const botName = booking.eventName?.trim() || `Consultation with ${booking.inviteeName}`;
    const joinAt = booking.startTime?.toISOString();

    const bot = await createRecallBot({
      meetingLink: meetingUrl,
      botName,
      joinAt,
    });

    logger.info('Recall.ai bot scheduled for Calendly booking', {
      bookingId: booking.id,
      recallBotId: bot.id,
      meetingUrl,
      joinAt: joinAt ?? null,
    });

    return this.repository.updateRecallFields(booking.id, {
      meetingUrl,
      recallBotId: bot.id,
      recordingStatus: 'scheduled',
    });
  }

  async handleBotStatusChange(botId: string, event: string): Promise<void> {
    const booking = await this.repository.findByRecallBotId(botId);
    if (!booking) {
      logger.warn('Recall webhook for unknown bot id', { botId, event });
      return;
    }

    logger.info('Recall bot status change', { bookingId: booking.id, botId, event });

    switch (event) {
      case 'bot.in_call_recording':
        await this.repository.updateRecallFields(booking.id, { recordingStatus: 'live' });
        break;
      case 'bot.call_ended':
        await this.repository.updateRecallFields(booking.id, { recordingStatus: 'processing' });
        break;
      case 'bot.done':
        await this.syncTranscript(booking.id);
        break;
      case 'bot.fatal':
        await this.repository.updateRecallFields(booking.id, { recordingStatus: 'failed' });
        logger.warn('Recall bot reported a fatal error', { bookingId: booking.id, botId });
        break;
      default:
        logger.info('Recall webhook event (no status change)', { bookingId: booking.id, event });
    }
  }

  async syncTranscript(bookingId: string): Promise<void> {
    const booking = await this.repository.findById(bookingId);
    if (!booking) {
      logger.warn('Cannot sync transcript — booking not found', { bookingId });
      return;
    }

    if (booking.transcript) {
      logger.info('Transcript already synced for booking', { bookingId });
      if (booking.recordingStatus !== 'completed') {
        await this.repository.updateRecallFields(bookingId, { recordingStatus: 'completed' });
      }
      return;
    }

    if (!booking.recallBotId) {
      logger.warn('Cannot sync transcript — no Recall bot on booking', { bookingId });
      return;
    }

    const bot = await getRecallBot(booking.recallBotId);
    const recordingId = bot.recordings[0]?.id;

    if (!recordingId) {
      logger.info('Recall recording not ready yet', {
        bookingId,
        botStatus: getLatestRecallStatusCode(bot) ?? 'unknown',
      });
      return;
    }

    const recording = await getRecallRecording(recordingId);

    if (recording.status.code === 'failed' || recording.status.code === 'deleted') {
      await this.repository.updateRecallFields(bookingId, {
        recordingStatus: 'failed',
        recallRecordingId: recordingId,
      });
      logger.warn('Recall recording unavailable', { bookingId, status: recording.status.code });
      return;
    }

    const transcriptArtifact = recording.media_shortcuts.transcript;
    if (
      recording.status.code !== 'done' ||
      !transcriptArtifact ||
      transcriptArtifact.status.code !== 'done'
    ) {
      logger.info('Recall transcript still processing', { bookingId, recordingId });
      return;
    }

    const items = await fetchRecallTranscriptData(transcriptArtifact.data.download_url);
    if (items.length === 0) {
      logger.info('Recall transcript download returned empty', { bookingId, recordingId });
      return;
    }

    const sentences: TranscriptSentence[] = items.map((item) => ({
      speakerName: item.participant.name,
      text: item.words.map((word) => word.text).join(' '),
      startTime: item.words[0]?.start_timestamp.relative ?? null,
      endTime: item.words.at(-1)?.end_timestamp.relative ?? null,
    }));

    let summary: string | null = null;
    try {
      summary = await generateMeetingSummary({
        sentences,
        eventName: booking.eventName,
        inviteeName: booking.inviteeName,
      });
    } catch (error) {
      logger.warn('Failed to generate meeting summary', {
        bookingId,
        message: error instanceof Error ? error.message : String(error),
      });
    }

    await this.repository.upsertTranscript({
      calendlyBookingId: bookingId,
      recallRecordingId: recordingId,
      sentences,
      summary,
      fetchedAt: new Date(),
    });

    await this.repository.updateRecallFields(bookingId, {
      recallRecordingId: recordingId,
      recordingStatus: 'completed',
    });

    logger.info('Calendly booking transcript saved', {
      bookingId,
      recordingId,
      sentenceCount: sentences.length,
    });
  }

  private async resolveMeetingUrl(
    booking: CalendlyBookingEntity,
    webhook: CalendlyWebhookPayload,
  ): Promise<string | null> {
    // A real conferencing URL already on the booking can be used immediately.
    if (isSupportedMeetingUrl(booking.meetingUrl)) {
      return booking.meetingUrl;
    }

    // Calendly only exposes a redirect stub (calendly.com/events/{id}/google_meet)
    // that 302s to the real link once provisioned. Follow it, retrying while the
    // conference is still "processing".
    const rawFromWebhook = getRawJoinUrlFromLocation(webhook.payload.scheduled_event?.location);
    const maxAttempts = 10;
    const delayMs = 15_000;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const resolved = await resolveConferenceUrl(rawFromWebhook);
      if (resolved) {
        logger.info('Resolved conferencing URL for booking', {
          bookingId: booking.id,
          attempt,
          meetingUrl: resolved,
        });
        return resolved;
      }

      if (attempt < maxAttempts) {
        logger.info('Calendly meeting link not ready yet — retrying', {
          bookingId: booking.id,
          attempt,
          maxAttempts,
          rawUrl: rawFromWebhook,
        });
        await sleep(delayMs);
      }
    }

    return null;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const calendlyRecallService = new CalendlyRecallService();
