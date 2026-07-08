import { verifyRecallWebhook, type RecallWebhookPayload } from '../utils/recall-webhook';
import { calendlyRecallService } from './calendly-recall.service';

export class RecallWebhookService {
  constructor(private readonly recallService = calendlyRecallService) {}

  verify(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): RecallWebhookPayload {
    return verifyRecallWebhook(rawBody, headers);
  }

  async process(payload: RecallWebhookPayload): Promise<void> {
    await this.recallService.handleBotStatusChange(payload.data.bot.id, payload.event);
  }
}

export const recallWebhookService = new RecallWebhookService();
