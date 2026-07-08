import { describe, expect, test } from "bun:test";
import {
  DRAFT_PROGRESS,
  WEBINAR_PROGRESS,
  formatDraftButtonLabel,
  formatDraftGenerationError,
  formatJobProgressLabel,
} from "../draft-generation-messages";
import type { GenerationStatus } from "@/lib/bae/services/bae-content.service";

function status(patch: Partial<GenerationStatus>): GenerationStatus {
  return {
    status: "RUNNING",
    jobId: "job-1",
    ...patch,
  };
}

describe("formatJobProgressLabel", () => {
  test("returns generic generating label for pending blog jobs", () => {
    expect(formatJobProgressLabel(status({ status: "PENDING", currentStep: "QUEUED" }), "BLOG")).toBe(
      DRAFT_PROGRESS.generating,
    );
  });

  test("returns webinar staging labels by step", () => {
    expect(formatJobProgressLabel(status({ currentStep: "DRAFTING" }), "WEBINAR")).toBe(
      WEBINAR_PROGRESS.writingScript,
    );
    expect(formatJobProgressLabel(status({ currentStep: "ASSEMBLING" }), "WEBINAR")).toBe(
      WEBINAR_PROGRESS.assembling,
    );
  });

  test("returns finishing label for late blog steps", () => {
    expect(formatJobProgressLabel(status({ currentStep: "ASSEMBLING" }), "BLOG")).toBe(
      DRAFT_PROGRESS.finishing,
    );
  });
});

describe("formatDraftButtonLabel", () => {
  test("uses webinar copy for webinar topics", () => {
    expect(formatDraftButtonLabel({ isWorking: false, isRetry: false, contentType: "WEBINAR" })).toBe(
      "Create webinar",
    );
    expect(formatDraftButtonLabel({ isWorking: true, isRetry: false, contentType: "WEBINAR" })).toBe(
      WEBINAR_PROGRESS.generating,
    );
  });
});

describe("formatDraftGenerationError", () => {
  test("hides internal validation errors", () => {
    expect(
      formatDraftGenerationError(
        "Draft failed BAE blog validation (missing excerpt in frontmatter) — try Regenerate.",
      ),
    ).toBe("The draft did not pass quality checks. Tap Try again or Regenerate.");
  });

  test("uses webinar wording when content type is webinar", () => {
    expect(
      formatDraftGenerationError("402 Insufficient credits", "WEBINAR"),
    ).toBe("Webinar writing is temporarily unavailable. Try again later.");
  });

  test("hides queue jargon", () => {
    expect(formatDraftGenerationError("Job already queued or running for topic")).toBe(
      "A draft is already in progress or ready for this topic. Refresh the page, or open Content Queue.",
    );
  });
});
