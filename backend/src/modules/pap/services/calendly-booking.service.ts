import { NotFoundError, ValidationError } from '../../../errors/app-error';
import { isLlmConfigured } from '../../../config/env';
import { type CalendlyBookingEntity } from '../models/calendly-booking.types';
import { calendlyBookingRepository } from '../repositories/calendly-booking.repository';
import { generateMeetingSummary } from './meeting-summary.service';

export class CalendlyBookingService {
  constructor(private readonly repository = calendlyBookingRepository) {}

  async listBookings(): Promise<CalendlyBookingEntity[]> {
    return this.repository.findAll();
  }

  async getBookingById(id: string): Promise<CalendlyBookingEntity> {
    const booking = await this.repository.findById(id);
    if (!booking) {
      throw new NotFoundError('Calendly booking not found');
    }
    return booking;
  }

  async regenerateSummary(id: string): Promise<CalendlyBookingEntity> {
    const booking = await this.getBookingById(id);

    const sentences = booking.transcript?.sentences ?? [];
    if (!booking.transcript || sentences.length === 0) {
      throw new ValidationError('No transcript available to summarize for this meeting');
    }

    if (!isLlmConfigured()) {
      throw new ValidationError(
        'AI summaries are not configured — set OPENROUTER_API_KEY on the backend',
      );
    }

    const summary = await generateMeetingSummary({
      sentences,
      eventName: booking.eventName,
      inviteeName: booking.inviteeName,
    });

    if (!summary) {
      throw new ValidationError('The AI did not return a summary — please try again');
    }

    await this.repository.updateTranscriptSummary(id, summary);
    return this.getBookingById(id);
  }
}

export const calendlyBookingService = new CalendlyBookingService();
