import { apiClient } from "@/lib/api/client";
import { BAE_ENDPOINTS } from "@/lib/api/endpoints";
import type { BaeLlmStatus } from "@/lib/bae/types/llm-status.types";

type ApiResponse<T> = { success: boolean; data: T };

export const baeSystemService = {
  async getLlmStatus(options?: { refresh?: boolean }): Promise<BaeLlmStatus> {
    const query = options?.refresh ? "?refresh=true" : "";
    const response = await apiClient.get<ApiResponse<BaeLlmStatus>>(
      `${BAE_ENDPOINTS.SYSTEM_LLM_STATUS}${query}`,
    );
    return response.data;
  },
};
