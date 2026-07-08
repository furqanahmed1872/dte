import { type Request, type Response } from 'express';
import { toCalendlyBookingResponse } from './calendly-booking.mapper';
import { calendlyWebhookService } from '../services/calendly-webhook.service';

type CalendlyWebhookRequest = Request & {
  body: Buffer;
};

export class CalendlyWebhookController {
  constructor(private readonly service = calendlyWebhookService) {}

  handle = async (req: CalendlyWebhookRequest, res: Response): Promise<void> => {
    const signatureHeader = req.header('Calendly-Webhook-Signature');
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');

    const booking = await this.service.handleWebhook(rawBody, signatureHeader);

    if (!booking) {
      res.status(200).json({ success: true, skipped: true });
      return;
    }

    res.status(200).json({
      success: true,
      data: toCalendlyBookingResponse(booking),
    });
  };
}

export const calendlyWebhookController = new CalendlyWebhookController();
