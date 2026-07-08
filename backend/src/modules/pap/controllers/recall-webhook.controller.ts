import { type Request, type Response } from 'express';
import { logger } from '../../../config/logger';
import { recallWebhookService } from '../services/recall-webhook.service';

type RecallWebhookRequest = Request & {
  body: Buffer;
};

export class RecallWebhookController {
  constructor(private readonly service = recallWebhookService) {}

  handle = async (req: RecallWebhookRequest, res: Response): Promise<void> => {
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');

    let payload;
    try {
      payload = this.service.verify(rawBody, req.headers);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.warn('Recall webhook signature verification failed', { message });
      res.status(401).json({ success: false, message: 'Invalid signature' });
      return;
    }

    logger.info('Recall webhook accepted', { event: payload.event, botId: payload.data.bot.id });
    res.status(200).json({ success: true });

    try {
      await this.service.process(payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error('Failed to process Recall webhook', { event: payload.event, message });
    }
  };
}

export const recallWebhookController = new RecallWebhookController();
