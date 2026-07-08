import { apiClient } from "@/lib/api/client";
import { PAP_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  Meeting,
  MeetingDetailResponse,
  MeetingListResponse
} from "@/lib/pap/types/meetings.types";

export const papMeetingsService = {
  async listMeetings(): Promise<Meeting[]> {
    const response = await apiClient.get<MeetingListResponse>(PAP_ENDPOINTS.MEETINGS);
    return response.data;
  },

  async getMeeting(id: string): Promise<Meeting> {
    const response = await apiClient.get<MeetingDetailResponse>(PAP_ENDPOINTS.MEETING(id));
    return response.data;
  },

  async regenerateSummary(id: string): Promise<Meeting> {
    const response = await apiClient.post<MeetingDetailResponse>(
      PAP_ENDPOINTS.MEETING_SUMMARY(id),
      {}
    );
    return response.data;
  }
};
