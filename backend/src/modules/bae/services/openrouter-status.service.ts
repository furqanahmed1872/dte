import { env, isLlmConfigured } from '../../../config/env';
import { logger } from '../../../config/logger';
import type { LlmErrorCode } from '../utils/llm-error';

const DEFAULT_OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const CACHE_TTL_MS = 60_000;

export type LlmOperationalStatus =
  | 'ok'
  | 'low'
  | 'exhausted'
  | 'not_configured'
  | 'unknown';

export type LlmStatusDto = {
  status: LlmOperationalStatus;
  configured: boolean;
  remainingCredits: number | null;
  creditLimit: number | null;
  usageCredits: number | null;
  message: string | null;
  checkedAt: string;
  /** When a recent job failed for credits — surfaces banner even if /key is stale. */
  lastJobErrorCode: LlmErrorCode | null;
};

type OpenRouterKeyResponse = {
  data?: {
    limit?: number | null;
    limit_remaining?: number | null;
    usage?: number;
  };
};

let cache: { expiresAt: number; value: LlmStatusDto } | null = null;
let lastJobErrorCode: LlmErrorCode | null = null;

export function recordLlmJobError(code: LlmErrorCode | null): void {
  lastJobErrorCode = code;
  cache = null;
}

export async function getLlmStatus(options?: { bypassCache?: boolean }): Promise<LlmStatusDto> {
  const now = Date.now();
  if (!options?.bypassCache && cache && cache.expiresAt > now) {
    return { ...cache.value, lastJobErrorCode };
  }

  const checkedAt = new Date().toISOString();

  if (!isLlmConfigured()) {
    const value: LlmStatusDto = {
      status: 'not_configured',
      configured: false,
      remainingCredits: null,
      creditLimit: null,
      usageCredits: null,
      message:
        'AI draft writing is not configured. Set OPENROUTER_API_KEY on the server.',
      checkedAt,
      lastJobErrorCode,
    };
    cache = { expiresAt: now + CACHE_TTL_MS, value };
    return { ...value };
  }

  const lowThreshold = env.OPENROUTER_LOW_CREDITS_USD;

  try {
    const baseUrl = env.OPENROUTER_BASE_URL ?? DEFAULT_OPENROUTER_BASE_URL;
    const response = await fetch(`${baseUrl}/key`, {
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
      },
      signal: AbortSignal.timeout(8_000),
    });

    if (!response.ok) {
      logger.warn('OpenRouter key status request failed', { status: response.status });
      const value: LlmStatusDto = {
        status: lastJobErrorCode === 'LLM_CREDITS_EXHAUSTED' ? 'exhausted' : 'unknown',
        configured: true,
        remainingCredits: null,
        creditLimit: null,
        usageCredits: null,
        message: null,
        checkedAt,
        lastJobErrorCode,
      };
      cache = { expiresAt: now + CACHE_TTL_MS, value };
      return value;
    }

    const payload = (await response.json()) as OpenRouterKeyResponse;
    const limitRemaining = payload.data?.limit_remaining ?? null;
    const limit = payload.data?.limit ?? null;
    const usage = payload.data?.usage ?? null;

    let status: LlmOperationalStatus = 'ok';
    let message: string | null = null;

    if (limitRemaining !== null && limitRemaining <= 0) {
      status = 'exhausted';
      message =
        'OpenRouter credits are exhausted. Draft and image generation will fail until credits are added.';
    } else if (limitRemaining !== null && limitRemaining < lowThreshold) {
      status = 'low';
      message = `OpenRouter credits are running low ($${limitRemaining.toFixed(2)} remaining). Top up credits to continue draft generation.`;
    }

    if (lastJobErrorCode === 'LLM_CREDITS_EXHAUSTED' && status === 'ok') {
      status = 'exhausted';
      message =
        message ??
        'A recent draft failed because OpenRouter credits appear exhausted. Top up credits and try again.';
    }

    const value: LlmStatusDto = {
      status,
      configured: true,
      remainingCredits: limitRemaining,
      creditLimit: limit,
      usageCredits: usage,
      message,
      checkedAt,
      lastJobErrorCode,
    };
    cache = { expiresAt: now + CACHE_TTL_MS, value };
    return value;
  } catch (err) {
    logger.warn('OpenRouter key status check error', {
      error: err instanceof Error ? err.message : String(err),
    });
    const value: LlmStatusDto = {
      status: lastJobErrorCode === 'LLM_CREDITS_EXHAUSTED' ? 'exhausted' : 'unknown',
      configured: true,
      remainingCredits: null,
      creditLimit: null,
      usageCredits: null,
      message: null,
      checkedAt,
      lastJobErrorCode,
    };
    cache = { expiresAt: now + CACHE_TTL_MS, value };
    return value;
  }
}
