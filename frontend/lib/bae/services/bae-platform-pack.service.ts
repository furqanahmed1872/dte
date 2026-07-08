import { apiClient } from "@/lib/api/client";
import { BAE_ENDPOINTS } from "@/lib/api/endpoints";
import type { CalendarEvent, PlatformPackRow } from "@/lib/bae/types/dashboard.types";

type ApiResponse<T> = { success: boolean; data: T };

export type UpdatePlatformPackInput = {
  platformCopy?: string;
  markReviewed?: boolean;
};

export type SchedulePlatformPackInput = {
  scheduledAt: string;
};

export type SendToPapResult = {
  platformPackId: string;
  papIngestId: string;
  ingestStatus: string;
  publishStatus: string;
};

export type PublishPlatformPackResult = {
  platformPackId: string;
  papIngestId: string;
  platformPostUrl: string;
  publishStatus: string;
};

export const baePlatformPackService = {
  async listPacks(): Promise<PlatformPackRow[]> {
    const response = await apiClient.get<ApiResponse<PlatformPackRow[]>>(
      BAE_ENDPOINTS.DASHBOARD_PLATFORM_PACKS
    );
    return response.data;
  },

  async listCalendar(): Promise<CalendarEvent[]> {
    const response = await apiClient.get<ApiResponse<CalendarEvent[]>>(
      BAE_ENDPOINTS.DASHBOARD_CALENDAR
    );
    return response.data;
  },

  async listByContent(contentId: string): Promise<PlatformPackRow[]> {
    const response = await apiClient.get<ApiResponse<PlatformPackRow[]>>(
      BAE_ENDPOINTS.CONTENT_PLATFORM_PACKS(contentId)
    );
    return response.data;
  },

  async updatePack(id: string, input: UpdatePlatformPackInput): Promise<PlatformPackRow> {
    const response = await apiClient.patch<ApiResponse<PlatformPackRow>>(
      BAE_ENDPOINTS.PLATFORM_PACK(id),
      input
    );
    return response.data;
  },

  async schedulePack(id: string, input: SchedulePlatformPackInput): Promise<PlatformPackRow> {
    const response = await apiClient.patch<ApiResponse<PlatformPackRow>>(
      BAE_ENDPOINTS.PLATFORM_PACK_SCHEDULE(id),
      input
    );
    return response.data;
  },

  async publishPack(id: string): Promise<PublishPlatformPackResult> {
    const response = await apiClient.post<ApiResponse<PublishPlatformPackResult>>(
      BAE_ENDPOINTS.PLATFORM_PACK_PUBLISH(id),
      {}
    );
    return response.data;
  },

  async sendToPap(id: string): Promise<SendToPapResult> {
    const response = await apiClient.post<ApiResponse<SendToPapResult>>(
      BAE_ENDPOINTS.PLATFORM_PACK_SEND_TO_PAP(id),
      {}
    );
    return response.data;
  }
};
