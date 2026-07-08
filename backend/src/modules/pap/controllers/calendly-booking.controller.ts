import { type Request, type Response } from 'express';
import { toCalendlyBookingResponse } from './calendly-booking.mapper';
import { calendlyBookingService } from '../services/calendly-booking.service';

export class CalendlyBookingController {
  constructor(private readonly service = calendlyBookingService) {}

  listBookings = async (_req: Request, res: Response): Promise<void> => {
    const bookings = await this.service.listBookings();

    res.status(200).json({
      success: true,
      data: bookings.map(toCalendlyBookingResponse),
    });
  };

  getBookingById = async (req: Request, res: Response): Promise<void> => {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    const booking = await this.service.getBookingById(id);

    res.status(200).json({
      success: true,
      data: toCalendlyBookingResponse(booking),
    });
  };

  regenerateSummary = async (req: Request, res: Response): Promise<void> => {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    const booking = await this.service.regenerateSummary(id);

    res.status(200).json({
      success: true,
      data: toCalendlyBookingResponse(booking),
    });
  };
}

export const calendlyBookingController = new CalendlyBookingController();
