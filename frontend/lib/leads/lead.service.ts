import { apiClient } from "@/lib/api/client";
import { LEAD_ENDPOINTS } from "@/lib/api/endpoints";
import type { LeadListResponse } from "./lead.types";

export const leadService = {
  list: () => apiClient.get<LeadListResponse>(LEAD_ENDPOINTS.LIST),
};
