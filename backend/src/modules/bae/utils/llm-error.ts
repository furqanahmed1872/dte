/** Classify OpenRouter / LLM failures for UI and job status. */
export type LlmErrorCode =
  | 'LLM_NOT_CONFIGURED'
  | 'LLM_CREDITS_EXHAUSTED'
  | 'LLM_AUTH_FAILED'
  | 'LLM_RATE_LIMIT';

const CREDITS_PATTERNS = [
  '402',
  'payment required',
  'insufficient credits',
  'insufficient credit',
  'credit balance',
  'negative credit',
  'not enough credits',
  'requires more credits',
];

const AUTH_PATTERNS = ['invalid api key', 'invalid authentication', 'unauthorized', 'user not found'];

export function classifyLlmError(message?: string | null): LlmErrorCode | null {
  if (!message?.trim()) return null;
  const lower = message.toLowerCase();

  if (lower.includes('llm not configured') || lower.includes('api key is not configured')) {
    return 'LLM_NOT_CONFIGURED';
  }
  if (CREDITS_PATTERNS.some((p) => lower.includes(p))) {
    return 'LLM_CREDITS_EXHAUSTED';
  }
  if (lower.includes('429') || lower.includes('rate limit')) {
    return 'LLM_RATE_LIMIT';
  }
  if (
    lower.includes('401') &&
    (lower.includes('openrouter') || AUTH_PATTERNS.some((p) => lower.includes(p)))
  ) {
    return 'LLM_AUTH_FAILED';
  }

  return null;
}

/** User-facing copy for blocked generation jobs. */
export function llmErrorUserMessage(code: LlmErrorCode): string {
  switch (code) {
    case 'LLM_NOT_CONFIGURED':
      return 'AI draft writing is not configured on this server. Set OPENROUTER_API_KEY and restart the backend.';
    case 'LLM_CREDITS_EXHAUSTED':
      return 'OpenRouter AI credits are exhausted. Draft and image generation are paused until credits are replenished.';
    case 'LLM_AUTH_FAILED':
      return 'OpenRouter rejected the API key. Check OPENROUTER_API_KEY on the server and restart the backend.';
    case 'LLM_RATE_LIMIT':
      return 'OpenRouter rate limit reached. Wait a minute and try again.';
  }
}

export function normalizeLlmBlockedReason(message: string): string {
  const code = classifyLlmError(message);
  if (code) return llmErrorUserMessage(code);
  return message;
}
