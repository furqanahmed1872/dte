import type { LlmErrorCode, LlmOperationalStatus } from "@/lib/bae/types/llm-status.types";

export const BAE_LLM_STATUS_REFRESH_EVENT = "bae-llm-status-refresh";

const CREDITS_ERROR_CODES = new Set<LlmErrorCode>([
  "LLM_CREDITS_EXHAUSTED",
  "LLM_NOT_CONFIGURED",
  "LLM_AUTH_FAILED",
]);

export function requestBaeLlmStatusRefresh(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(BAE_LLM_STATUS_REFRESH_EVENT));
}

export function isLlmCreditsRelatedCode(code?: LlmErrorCode | null): boolean {
  return code != null && CREDITS_ERROR_CODES.has(code);
}

export function isLlmCreditsRelatedMessage(message?: string | null): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes("credits are exhausted") ||
    lower.includes("credits are running low") ||
    lower.includes("llm not configured") ||
    lower.includes("openrouter") && (lower.includes("402") || lower.includes("payment required"))
  );
}

export function shouldShowLlmCreditsBanner(status: LlmOperationalStatus): boolean {
  return status === "low" || status === "exhausted" || status === "not_configured";
}

export function llmBannerTitle(status: LlmOperationalStatus): string {
  switch (status) {
    case "exhausted":
      return "AI credits exhausted";
    case "low":
      return "AI credits running low";
    case "not_configured":
      return "AI writing not configured";
    default:
      return "AI writing status";
  }
}

export function llmBannerDescription(
  status: LlmOperationalStatus,
  message: string | null,
  remainingCredits: number | null,
): string {
  if (message) return message;
  if (status === "low" && remainingCredits != null) {
    return `OpenRouter has $${remainingCredits.toFixed(2)} remaining. Top up credits to avoid draft generation failures.`;
  }
  if (status === "exhausted") {
    return "Draft and image generation are paused until OpenRouter credits are replenished.";
  }
  if (status === "not_configured") {
    return "Set OPENROUTER_API_KEY on the server to enable draft generation.";
  }
  return "";
}
