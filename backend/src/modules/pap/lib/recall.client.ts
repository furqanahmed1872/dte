import { env } from '../../../config/env';
import { logger } from '../../../config/logger';

function getApiKey(): string {
  if (!env.RECALL_API_KEY) {
    throw new Error('RECALL_API_KEY is not configured');
  }
  return env.RECALL_API_KEY;
}

/** Error thrown for non-2xx Recall.ai responses, carrying the full response body. */
export class RecallApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(`Recall.ai API error (HTTP ${status}): ${stringifyRecallBody(body)}`);
    this.name = 'RecallApiError';
  }
}

function stringifyRecallBody(body: unknown): string {
  if (body === null || body === undefined || body === '') {
    return '<empty response body>';
  }
  if (typeof body === 'string') {
    return body;
  }
  try {
    return JSON.stringify(body);
  } catch {
    return String(body);
  }
}

async function recallFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${env.RECALL_API_URL}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Token ${getApiKey()}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  const rawText = await res.text();
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = rawText;
    }
  }

  if (!res.ok) {
    logger.error('Recall.ai API request failed', {
      method: options.method ?? 'GET',
      url,
      status: res.status,
      responseBody: parsed,
    });
    throw new RecallApiError(res.status, parsed);
  }

  return parsed as T;
}

export interface RecallBot {
  id: string;
  status_changes: Array<{ code: string; sub_code: string | null; created_at: string }>;
  recordings: Array<{ id: string }>;
}

export async function createRecallBot(options: {
  meetingLink: string;
  botName: string;
  joinAt?: string;
}): Promise<{ id: string }> {
  logger.info('Creating Recall.ai bot', {
    meetingUrl: options.meetingLink,
    botName: options.botName,
    joinAt: options.joinAt ?? null,
  });

  return recallFetch<{ id: string }>('/bot/', {
    method: 'POST',
    body: JSON.stringify({
      meeting_url: options.meetingLink,
      bot_name: options.botName,
      ...(options.joinAt ? { join_at: options.joinAt } : {}),
      recording_config: {
        transcript: {
          provider: { recallai_streaming: { mode: 'prioritize_accuracy', language_code: 'auto' } },
        },
      },
    }),
  });
}

export async function getRecallBot(botId: string): Promise<RecallBot> {
  return recallFetch<RecallBot>(`/bot/${botId}/`);
}

export function getLatestRecallStatusCode(bot: RecallBot): string | null {
  return bot.status_changes.at(-1)?.code ?? null;
}

export interface RecallRecording {
  id: string;
  status: { code: 'processing' | 'paused' | 'done' | 'failed' | 'deleted' };
  media_shortcuts: {
    transcript: { status: { code: string }; data: { download_url: string } } | null;
  };
}

export async function getRecallRecording(recordingId: string): Promise<RecallRecording> {
  return recallFetch<RecallRecording>(`/recording/${recordingId}/`);
}

export interface RecallTranscriptWord {
  text: string;
  start_timestamp: { relative: number | null };
  end_timestamp: { relative: number | null };
}

export interface RecallTranscriptItem {
  participant: { name: string | null };
  words: RecallTranscriptWord[];
}

export async function fetchRecallTranscriptData(downloadUrl: string): Promise<RecallTranscriptItem[]> {
  const res = await fetch(downloadUrl);
  if (!res.ok) {
    throw new Error(`Failed to download transcript data (HTTP ${res.status})`);
  }
  return (await res.json()) as RecallTranscriptItem[];
}

export function isRecallConfigured(): boolean {
  return Boolean(env.RECALL_API_KEY);
}
