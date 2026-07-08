import { apiClient } from "@/lib/api/client";
import { CLIENT_ENDPOINTS } from "@/lib/api/endpoints";
import type { ClientDetailResponse, ClientDocsResponse, ClientListResponse } from "./client.types";

export const clientService = {
  list: (page: number, limit: number) => apiClient.get<ClientListResponse>(CLIENT_ENDPOINTS.LIST(page, limit)),

  get: (clientId: string) => apiClient.get<ClientDetailResponse>(CLIENT_ENDPOINTS.DETAIL(clientId)),

  docs: (clientId: string) => apiClient.get<ClientDocsResponse>(CLIENT_ENDPOINTS.DOCS(clientId)),
};
