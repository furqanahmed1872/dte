import { toast } from "sonner";

import {
  formatDraftGenerationError,
  isLlmCreditsGenerationError,
} from "@/lib/bae/draft-generation-messages";
import { requestBaeLlmStatusRefresh } from "@/lib/bae/llm-status";
import type { LlmErrorCode } from "@/lib/bae/types/llm-status.types";

export function draftProgressToastId(topicId: string): string {
  return `bae-draft-progress-${topicId}`;
}

export function showDraftProgress(topicId: string, message: string, topicTitle?: string): void {
  const label = topicTitle ? `${topicTitle}: ${message}` : message;
  toast.message(label, { id: draftProgressToastId(topicId) });
}

export function dismissDraftProgress(topicId: string): void {
  toast.dismiss(draftProgressToastId(topicId));
}

export function draftSuccessToastId(topicId: string): string {
  return `bae-draft-success-${topicId}`;
}

export function showDraftSuccess(
  topicId: string,
  message: string,
  action?: { label: string; onClick: () => void }
): void {
  toast.success(message, {
    id: draftSuccessToastId(topicId),
    ...(action ? { action } : {}),
  });
}

export function showDraftFailure(
  topicId: string,
  error: unknown,
  options?: { errorCode?: LlmErrorCode | null; topicTitle?: string; contentType?: string | null },
): void {
  const raw = error instanceof Error ? error.message : "Could not generate draft";
  const message = formatDraftGenerationError(raw, options?.contentType);
  const label = options?.topicTitle ? `"${options.topicTitle}" — ${message}` : message;
  const creditsIssue = isLlmCreditsGenerationError(raw, options?.errorCode);

  if (creditsIssue) {
    requestBaeLlmStatusRefresh();
    toast.error(label, {
      id: `bae-draft-credits-${topicId}`,
      duration: 15000,
    });
    return;
  }

  toast.error(label, { duration: 12000 });
}
