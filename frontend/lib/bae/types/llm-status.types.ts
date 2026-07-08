export type LlmErrorCode =
  | "LLM_NOT_CONFIGURED"
  | "LLM_CREDITS_EXHAUSTED"
  | "LLM_AUTH_FAILED"
  | "LLM_RATE_LIMIT";

export type LlmOperationalStatus =
  | "ok"
  | "low"
  | "exhausted"
  | "not_configured"
  | "unknown";

export type BaeLlmStatus = {
  status: LlmOperationalStatus;
  configured: boolean;
  remainingCredits: number | null;
  creditLimit: number | null;
  usageCredits: number | null;
  message: string | null;
  checkedAt: string;
  lastJobErrorCode: LlmErrorCode | null;
};
