import { ChatOpenAI } from '@langchain/openai';

import { env } from '../../../config/env';

const DEFAULT_OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

export type BaeLlmRole = 'extraction' | 'content';

export type BaeLlmOptions = {
  /** Override default output token cap (content role defaults to 4096). */
  maxTokens?: number;
};

/**
 * OpenRouter-backed chat model (OpenAI-compatible API).
 * Configure OPENROUTER_API_KEY in backend/.env (validated in config/env.ts).
 */
export function createBaeChatModel(
  role: BaeLlmRole = 'extraction',
  options?: BaeLlmOptions,
): ChatOpenAI | null {
  const apiKey = env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return null;
  }

  const model =
    role === 'content'
      ? (env.BAE_LLM_MODEL_CONTENT ?? 'openai/gpt-4o-mini')
      : (env.BAE_LLM_MODEL_EXTRACTION ?? 'openai/gpt-4o-mini');

  return new ChatOpenAI({
    model,
    temperature: role === 'extraction' ? 0 : 0.25,
    apiKey,
    timeout: env.BAE_LLM_TIMEOUT_MS,
    maxRetries: 2,
    maxTokens: options?.maxTokens ?? (role === 'content' ? 4096 : undefined),
    configuration: {
      baseURL: env.OPENROUTER_BASE_URL ?? DEFAULT_OPENROUTER_BASE_URL,
      defaultHeaders: {
        'HTTP-Referer': env.OPENROUTER_HTTP_REFERER ?? 'https://adminael.com',
        'X-Title': env.OPENROUTER_APP_TITLE ?? 'AEL BAE Source Intelligence',
      },
    },
  });
}

export { isLlmConfigured } from '../../../config/env';
