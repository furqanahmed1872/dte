import { Webhook } from 'svix';
import { env } from '../../../config/env';

export interface RecallWebhookPayload {
  event: string;
  data: {
    bot: { id: string; metadata: Record<string, string | number | boolean | null> };
  };
}

export function verifyRecallWebhook(
  rawBody: Buffer,
  headers: Record<string, string | string[] | undefined>,
): RecallWebhookPayload {
  if (env.RECALL_WEBHOOK_SKIP_VERIFY) {
    return JSON.parse(rawBody.toString('utf8')) as RecallWebhookPayload;
  }

  if (!env.RECALL_WEBHOOK_SECRET) {
    throw new Error('RECALL_WEBHOOK_SECRET is not configured');
  }

  const wh = new Webhook(env.RECALL_WEBHOOK_SECRET);

  const normalizedHeaders: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (value !== undefined) {
      const normalized = Array.isArray(value) ? value[0] : value;
      if (normalized !== undefined) {
        normalizedHeaders[key] = normalized;
      }
    }
  }

  return wh.verify(rawBody, normalizedHeaders) as RecallWebhookPayload;
}
