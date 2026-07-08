import type { GenerationStatus } from "@/lib/bae/services/bae-content.service";
import type { LlmErrorCode } from "@/lib/bae/types/llm-status.types";

export type GenerationContentType = "BLOG" | "WEBINAR";

export function isWebinarContentType(contentType?: string | null): boolean {
  return contentType === "WEBINAR";
}

export function isWebinarTopicType(topicType?: string | null): boolean {
  return topicType === "WEBINAR";
}

/** User-facing copy for blog draft generation — no queue/worker/step jargon. */
export const DRAFT_PROGRESS = {
  starting: "Starting draft…",
  generating: "Generating draft…",
  generatingImages: "Generating images…",
  finishing: "Finishing draft…",
} as const;

/** User-facing copy for webinar generation — same toast pattern, webinar wording + stages. */
export const WEBINAR_PROGRESS = {
  starting: "Starting webinar…",
  selectingSources: "Selecting sources…",
  extractingEvidence: "Extracting evidence…",
  writingScript: "Writing webinar script…",
  generatingImages: "Generating images…",
  assembling: "Assembling work packet…",
  finishing: "Finishing webinar…",
  generating: "Generating webinar…",
} as const;

const DRAFT_TEXT_STEPS = new Set([
  "QUEUED",
  "SOURCES_SELECTING",
  "SOURCES_SELECTED",
  "EXTRACTING",
  "EVIDENCE_READY",
  "DRAFTING",
]);

const IMAGE_STEPS = new Set(["DRAFT_SAVED", "GENERATING_IMAGE"]);

const FINISHING_STEPS = new Set(["ASSEMBLING", "COMPLETED"]);

export function isActiveJobStatus(status: GenerationStatus["status"]): boolean {
  return status === "PENDING" || status === "RUNNING";
}

function resolveProgressCopy(contentType?: GenerationContentType | string | null) {
  return isWebinarContentType(contentType) ? WEBINAR_PROGRESS : DRAFT_PROGRESS;
}

export function formatJobProgressLabel(
  status: GenerationStatus,
  contentType?: GenerationContentType | string | null,
): string {
  if (!isActiveJobStatus(status.status)) return "";

  const step = status.currentStep ?? "";
  const webinar = isWebinarContentType(contentType);

  if (webinar) {
    if (step === "QUEUED" || !step) return WEBINAR_PROGRESS.starting;
    if (step === "SOURCES_SELECTING" || step === "SOURCES_SELECTED") {
      return WEBINAR_PROGRESS.selectingSources;
    }
    if (step === "EXTRACTING" || step === "EVIDENCE_READY") {
      return WEBINAR_PROGRESS.extractingEvidence;
    }
    if (step === "DRAFTING") return WEBINAR_PROGRESS.writingScript;
    if (IMAGE_STEPS.has(step)) return WEBINAR_PROGRESS.generatingImages;
    if (step === "ASSEMBLING") return WEBINAR_PROGRESS.assembling;
    if (FINISHING_STEPS.has(step)) return WEBINAR_PROGRESS.finishing;
    return WEBINAR_PROGRESS.generating;
  }

  const progress = resolveProgressCopy(contentType);
  if (IMAGE_STEPS.has(step)) return progress.generatingImages;
  if (FINISHING_STEPS.has(step)) return progress.finishing;
  if (DRAFT_TEXT_STEPS.has(step) || !step) return progress.generating;

  return progress.generating;
}

export function formatDraftButtonLabel(options: {
  isWorking: boolean;
  isRetry: boolean;
  contentType?: GenerationContentType | string | null;
}): string {
  const webinar = isWebinarContentType(options.contentType);
  if (options.isWorking) {
    return webinar ? WEBINAR_PROGRESS.generating : DRAFT_PROGRESS.generating;
  }
  if (options.isRetry) return "Try again";
  return webinar ? "Create webinar" : "Create draft";
}

export function formatRegenerateButtonLabel(
  regenerating: boolean,
  contentType?: GenerationContentType | string | null,
): string {
  const webinar = isWebinarContentType(contentType);
  if (regenerating) {
    return webinar ? WEBINAR_PROGRESS.generating : DRAFT_PROGRESS.generating;
  }
  return "Regenerate";
}

export function formatGenerationStartingLabel(
  contentType?: GenerationContentType | string | null,
): string {
  return isWebinarContentType(contentType)
    ? WEBINAR_PROGRESS.starting
    : DRAFT_PROGRESS.starting;
}

export function formatGenerationSuccessLabel(
  contentType?: GenerationContentType | string | null,
): string {
  return isWebinarContentType(contentType) ? "webinar ready" : "draft ready";
}

/** Map internal/API errors to short, user-safe messages. */
export function formatDraftGenerationError(
  message: string,
  contentType?: GenerationContentType | string | null,
): string {
  const m = message.trim();
  const lower = m.toLowerCase();
  const webinar = isWebinarContentType(contentType);
  const artifact = webinar ? "webinar" : "draft";

  if (lower.includes("already queued or running") || lower.includes("already has a draft")) {
    return webinar
      ? "A webinar is already in progress or ready for this topic. Refresh the page, or open Content Queue."
      : "A draft is already in progress or ready for this topic. Refresh the page, or open Content Queue.";
  }
  if (lower.includes("topic not supported") || lower.includes("outside our approved")) {
    return m;
  }
  if (lower.includes("gate 2") || lower.includes("no successful fetches")) {
    return `Sources had no readable content. Try creating the ${artifact} again.`;
  }
  if (lower.includes("tier 0") || lower.includes("client evidence")) {
    return "This topic needs registry sources. Create a new topic and try again.";
  }
  if (lower.includes("invalid or expired token") || lower.includes("authentication")) {
    return "Your session expired. Sign in again and retry.";
  }
  if (lower.includes("no evidence packet")) {
    return "Sources are not ready yet. Try again in a moment.";
  }
  if (lower.includes("llm not configured")) {
    return webinar
      ? "Webinar writing is temporarily unavailable. Contact your administrator."
      : "Draft writing is temporarily unavailable. Contact your administrator.";
  }
  if (lower.includes("credits are exhausted") || lower.includes("insufficient credits")) {
    return "OpenRouter AI credits are exhausted. Draft generation is paused until credits are replenished.";
  }
  if (lower.includes("openrouter") && lower.includes("api key")) {
    return "OpenRouter rejected the server API key. Contact your administrator.";
  }
  if (lower.includes("timed out") || lower.includes("timeout")) {
    return "This is taking longer than usual. Check Content Queue shortly or try again.";
  }
  if (lower.includes("429") || lower.includes("rate limit")) {
    return "Too many requests. Wait a minute and try again.";
  }
  if (lower.includes("401") || lower.includes("402")) {
    return "OpenRouter AI credits or API access issue. Contact your administrator.";
  }
  if (lower.includes("openrouter")) {
    return "OpenRouter AI service is unavailable. Try again after credits are restored.";
  }
  if (
    lower.includes("webinar script failed") ||
    lower.includes("segment") ||
    lower.includes("script/slides") ||
    lower.includes("script too short") ||
    lower.includes("slide deck")
  ) {
    return "The presenter script is still too short. Tap Try again — generation runs in multiple steps and may take 5–8 minutes.";
  }
  if (lower.includes("too short") || lower.includes("draft failed bae") || lower.includes("validation")) {
    return `The ${artifact} did not pass quality checks. Tap Try again or Regenerate.`;
  }
  if (lower.includes("no usable source excerpts")) {
    return "Sources had no readable text. Try again to fetch different sources.";
  }
  if (lower.includes("blocked") || lower.includes("failed")) {
    return `We couldn't finish this ${artifact}. Please try again.`;
  }

  return `We couldn't generate this ${artifact}. Please try again.`;
}

export function isLlmCreditsGenerationError(
  message: string,
  errorCode?: LlmErrorCode | null,
): boolean {
  if (
    errorCode === "LLM_CREDITS_EXHAUSTED" ||
    errorCode === "LLM_NOT_CONFIGURED" ||
    errorCode === "LLM_AUTH_FAILED"
  ) {
    return true;
  }
  const lower = message.toLowerCase();
  return (
    lower.includes("credits are exhausted") ||
    lower.includes("insufficient credits") ||
    lower.includes("llm not configured") ||
    lower.includes("payment required") ||
    lower.includes("(402)")
  );
}
