import { apiClient } from "@/lib/api/client";
import { BAE_ENDPOINTS } from "@/lib/api/endpoints";
import type { ContentDetail, Destination, RoutingCtaRow } from "@/lib/bae/types/dashboard.types";
import type { CtaType, DestinationStatus, DestinationType } from "@/lib/bae/types/enums";
import { baeContentService } from "./bae-content.service";

type ApiResponse<T> = { success: boolean; data: T };

export type CreateDestinationInput = {
  destinationType: DestinationType;
  destinationName: string;
  destinationUrl: string;
  destinationStatus?: DestinationStatus;
  associatedServiceLine?: string;
  seoCluster?: string;
  campaignId?: string;
};

export type AssignRoutingInput = {
  destinationId: string;
  ctaText: string;
  ctaType: CtaType;
};

export type AssignRoutingResult = {
  contentAssetId: string;
  ctaId: string;
  destinationId: string;
  ctaText: string;
  destinationUrl: string;
  trackingCode: string | null;
  warnings: string[];
};

export const baeRoutingService = {
  async listQueue(): Promise<RoutingCtaRow[]> {
    const response = await apiClient.get<ApiResponse<RoutingCtaRow[]>>(BAE_ENDPOINTS.DASHBOARD_ROUTING);
    return response.data;
  },

  async listDestinations(status?: DestinationStatus): Promise<Destination[]> {
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    const response = await apiClient.get<ApiResponse<Destination[]>>(
      `${BAE_ENDPOINTS.DESTINATIONS}${query}`
    );
    return response.data;
  },

  async createDestination(input: CreateDestinationInput): Promise<Destination> {
    const response = await apiClient.post<ApiResponse<Destination>>(
      BAE_ENDPOINTS.DESTINATIONS,
      input
    );
    return response.data;
  },

  async updateDestination(id: string, input: Partial<CreateDestinationInput>): Promise<Destination> {
    const response = await apiClient.patch<ApiResponse<Destination>>(
      BAE_ENDPOINTS.DESTINATION(id),
      input
    );
    return response.data;
  },

  async retireDestination(id: string, force = false): Promise<Destination> {
    const response = await apiClient.delete<ApiResponse<Destination>>(
      BAE_ENDPOINTS.DESTINATION(id),
      { force }
    );
    return response.data;
  },

  async assignRouting(contentAssetId: string, input: AssignRoutingInput): Promise<AssignRoutingResult> {
    const response = await apiClient.patch<ApiResponse<AssignRoutingResult>>(
      BAE_ENDPOINTS.CONTENT_ROUTING(contentAssetId),
      input
    );
    return response.data;
  },

  async getContentDetail(contentAssetId: string): Promise<ContentDetail> {
    return baeContentService.getContentDetail(contentAssetId);
  },

  async verifyUrl(url: string): Promise<"live" | "broken"> {
    const response = await apiClient.post<ApiResponse<{ status: "live" | "broken" }>>(
      BAE_ENDPOINTS.ROUTING_VERIFY_URL,
      { url }
    );
    return response.data.status;
  }
};
