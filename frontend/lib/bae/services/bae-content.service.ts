import { apiClient } from "@/lib/api/client";
import { BAE_ENDPOINTS } from "@/lib/api/endpoints";
import type { ContentDetail, ContentQueueRow, TopicIntakeRow } from "@/lib/bae/types/dashboard.types";
import type { LlmErrorCode } from "@/lib/bae/types/llm-status.types";
import { requestBaeLlmStatusRefresh } from "@/lib/bae/llm-status";
import { isLlmCreditsGenerationError } from "@/lib/bae/draft-generation-messages";

type ApiResponse<T> = { success: boolean; data: T };

export type GenerateDraftInput = {
  contentType?: "BLOG" | "WEBINAR" | "ALERT" | "EDUCATIONAL";
  regenerate?: boolean;
  refetchSources?: boolean;
  contentAssetId?: string;
};

export type GenerateDraftResult = {
  topicId: string;
  jobId: string;
  status: "QUEUED";
  warnings: string[];
};

export type GenerationStatus = {
  jobId?: string;
  topicId?: string | null;
  jobType?: string;
  status: "IDLE" | "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "BLOCKED";
  currentStep?: string;
  stepLabel?: string;
  phase?: "EXTRACTING" | "DRAFTING" | "ASSEMBLING";
  startedAt?: string;
  finishedAt?: string;
  contentAssetId?: string;
  evidencePacketId?: string;
  workPacketId?: string;
  warnings: string[];
  errorMessage?: string;
  errorCode?: LlmErrorCode;
  regenerate: boolean;
  attemptCount?: number;
  maxAttempts?: number;
  queueAhead?: number;
  result?: TopicDiscoveryJobResult;
};

export type TopicDiscoverySuggestion = {
  title: string;
  summary: string;
  suggestedFormat: "BLOG" | "WEBINAR";
  categories: string[];
  whyNow?: string;
  sourceRefs: { businessKey: string; sourceName: string; tier: string }[];
};

export type TopicDiscoveryJobResult = {
  suggestions: TopicDiscoverySuggestion[];
  tiersScanned: string[];
  sourcesFetched: number;
};

export type TopicDiscoveryStartResult = {
  jobId: string;
  status: "QUEUED";
};

export type CreateTopicInput = {
  topicTitle: string;
  topicSummary?: string;
  contentFormat?: "BLOG" | "WEBINAR";
};

export type FetchSourcesInput = {
  refetchSources?: boolean;
};

export type FetchSourcesResult = {
  topicId: string;
  status: "COMPLETED" | "BLOCKED" | "PARTIAL";
  evidencePacketId?: string;
  blockedReason?: string;
  selectedBusinessKeys?: string[];
  selectedTiers?: Record<string, number>;
};

const POLL_INTERVAL_MS = 2500;
const POLL_TIMEOUT_MS = 20 * 60 * 1000;
const POLL_STUCK_WARN_MS = 90_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const baeContentService = {
  async listTopics(): Promise<TopicIntakeRow[]> {
    const response = await apiClient.get<ApiResponse<TopicIntakeRow[]>>(BAE_ENDPOINTS.DASHBOARD_TOPICS);
    return response.data;
  },

  async createTopic(input: CreateTopicInput): Promise<{ id: string; topicTitle: string }> {
    const response = await apiClient.post<ApiResponse<{ id: string; topicTitle: string }>>(
      BAE_ENDPOINTS.TOPIC_INTAKE,
      input
    );
    return response.data;
  },

  async fetchSources(topicId: string, input: FetchSourcesInput = {}): Promise<FetchSourcesResult> {
    const response = await apiClient.post<ApiResponse<FetchSourcesResult>>(
      BAE_ENDPOINTS.FETCH_SOURCES(topicId),
      { refetchSources: true, ...input }
    );
    return response.data;
  },

  async deleteTopic(topicId: string): Promise<void> {
    await apiClient.delete(BAE_ENDPOINTS.TOPIC_DELETE(topicId));
  },

  async listQueue(): Promise<ContentQueueRow[]> {
    const response = await apiClient.get<ApiResponse<ContentQueueRow[]>>(
      BAE_ENDPOINTS.DASHBOARD_CONTENT_QUEUE
    );
    return response.data;
  },

  async getContentDetail(id: string): Promise<ContentDetail> {
    const response = await apiClient.get<ApiResponse<ContentDetail>>(BAE_ENDPOINTS.CONTENT_DETAIL(id));
    return response.data;
  },

  async getHeroImageDataUrl(contentId: string): Promise<string | null> {
    const response = await apiClient.get<ApiResponse<{ dataUrl: string | null }>>(
      BAE_ENDPOINTS.CONTENT_HERO_IMAGE_DATA(contentId),
    );
    return response.data.dataUrl;
  },

  async getGenerationStatus(topicId: string): Promise<GenerationStatus> {
    const response = await apiClient.get<ApiResponse<GenerationStatus>>(
      BAE_ENDPOINTS.GENERATION_STATUS(topicId)
    );
    return response.data;
  },

  async startTopicDiscovery(): Promise<TopicDiscoveryStartResult> {
    const response = await apiClient.post<ApiResponse<TopicDiscoveryStartResult>>(
      BAE_ENDPOINTS.TOPIC_DISCOVER,
      {}
    );
    return response.data;
  },

  async pollDiscoveryJob(
    jobId: string,
    options?: {
      onUpdate?: (status: GenerationStatus) => void;
      intervalMs?: number;
      timeoutMs?: number;
    }
  ): Promise<GenerationStatus> {
    const intervalMs = options?.intervalMs ?? POLL_INTERVAL_MS;
    const timeoutMs = options?.timeoutMs ?? POLL_TIMEOUT_MS;
    const started = Date.now();
    let lastFingerprint = "";
    const terminalStatuses = new Set(["COMPLETED", "FAILED", "BLOCKED"]);

    while (Date.now() - started < timeoutMs) {
      const status = await this.getJobStatus(jobId);
      const fingerprint = `${status.status}|${status.currentStep ?? ""}|${status.stepLabel ?? ""}`;
      if (fingerprint !== lastFingerprint) {
        lastFingerprint = fingerprint;
        if (!terminalStatuses.has(status.status)) {
          options?.onUpdate?.(status);
        }
      }

      if (status.status === "COMPLETED") return status;
      if (status.status === "FAILED" || status.status === "BLOCKED") {
        if (
          isLlmCreditsGenerationError(status.errorMessage ?? "", status.errorCode as LlmErrorCode | undefined)
        ) {
          requestBaeLlmStatusRefresh();
        }
        throw new Error(status.errorMessage ?? `Topic discovery ${status.status.toLowerCase()}`);
      }

      await sleep(intervalMs);
    }

    throw new Error("Topic discovery is taking longer than expected. Try again shortly.");
  },

  async getJobStatus(jobId: string): Promise<GenerationStatus> {
    const response = await apiClient.get<ApiResponse<GenerationStatus>>(
      `${BAE_ENDPOINTS.JOB_STATUS(jobId)}?_=${Date.now()}`
    );
    return response.data;
  },

  async generateDraft(topicId: string, input: GenerateDraftInput = {}): Promise<GenerateDraftResult> {
    const response = await apiClient.post<ApiResponse<GenerateDraftResult>>(
      BAE_ENDPOINTS.GENERATE_DRAFT(topicId),
      { contentType: "BLOG", refetchSources: true, ...input }
    );
    return response.data;
  },

  async retryGeneration(topicId: string, input: GenerateDraftInput = {}): Promise<GenerateDraftResult> {
    const response = await apiClient.post<ApiResponse<GenerateDraftResult>>(
      BAE_ENDPOINTS.RETRY_GENERATION(topicId),
      { contentType: "BLOG", refetchSources: true, ...input }
    );
    return response.data;
  },

  async pollGenerationJob(
    jobId: string,
    options?: {
      onUpdate?: (status: GenerationStatus) => void;
      intervalMs?: number;
      timeoutMs?: number;
    }
  ): Promise<GenerationStatus> {
    const intervalMs = options?.intervalMs ?? POLL_INTERVAL_MS;
    const timeoutMs = options?.timeoutMs ?? POLL_TIMEOUT_MS;
    const started = Date.now();
    let lastFingerprint = "";
    let stuckWarned = false;
    const terminalStatuses = new Set(["COMPLETED", "FAILED", "BLOCKED"]);

    while (Date.now() - started < timeoutMs) {
      const status = await this.getJobStatus(jobId);
      const fingerprint = `${status.status}|${status.currentStep ?? ""}|${status.stepLabel ?? ""}`;
      if (fingerprint !== lastFingerprint) {
        lastFingerprint = fingerprint;
        if (!terminalStatuses.has(status.status)) {
          options?.onUpdate?.(status);
        }
      }

      if (
        !stuckWarned &&
        status.status === "PENDING" &&
        Date.now() - started >= POLL_STUCK_WARN_MS
      ) {
        stuckWarned = true;
        options?.onUpdate?.({
          ...status,
          stepLabel:
            status.stepLabel ??
            "Still working — this can take a few minutes. Keep this tab open.",
        });
      }

      if (status.status === "COMPLETED") return status;
      if (status.status === "FAILED" || status.status === "BLOCKED") {
        if (
          isLlmCreditsGenerationError(status.errorMessage ?? "", status.errorCode as LlmErrorCode | undefined)
        ) {
          requestBaeLlmStatusRefresh();
        }
        throw new Error(status.errorMessage ?? `Generation ${status.status.toLowerCase()}`);
      }

      await sleep(intervalMs);
    }

    throw new Error("Draft generation is taking longer than expected. Check Content Queue shortly or try again.");
  },

  async submitForApproval(contentId: string): Promise<void> {
    await apiClient.post(BAE_ENDPOINTS.CONTENT_SUBMIT_APPROVAL(contentId), {});
  },

  async rollbackVersion(
    contentId: string,
    targetVersion: number
  ): Promise<{ contentAssetId: string; versionNumber: number; restoredFromVersion: number }> {
    const response = await apiClient.post<
      ApiResponse<{ contentAssetId: string; versionNumber: number; restoredFromVersion: number }>
    >(BAE_ENDPOINTS.CONTENT_ROLLBACK(contentId), { targetVersion });
    return response.data;
  },

  async regenerateSection(
    contentId: string,
    input: { selectedText: string; instruction?: string }
  ): Promise<{ contentAssetId: string; versionNumber: number; warnings: string[] }> {
    const response = await apiClient.post<
      ApiResponse<{ contentAssetId: string; versionNumber: number; warnings: string[] }>
    >(BAE_ENDPOINTS.CONTENT_REGENERATE_SECTION(contentId), input);
    return response.data;
  },
};
