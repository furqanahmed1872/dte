import { apiClient } from "@/lib/api/client";
import { BAE_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  SourceDetail,
  SourceIntakeInput,
  SourceIntelligenceRow,
  SourceUpdateInput
} from "../types/dashboard.types";
import { FreshnessStatus } from "../types/enums";

const USE_FIXTURES = process.env.NEXT_PUBLIC_BAE_USE_FIXTURES === "true";

type ApiResponse<T> = { success: boolean; data: T };

let fixtureStore: SourceIntelligenceRow[] | null = null;

async function getFixtureStore(): Promise<SourceIntelligenceRow[]> {
  if (!fixtureStore) {
    const { sourceIntelligenceFixture } = await import("../fixtures/source-intelligence");
    fixtureStore = [...sourceIntelligenceFixture];
  }
  return fixtureStore;
}

function nextFixtureBusinessKey(tier: string, rows: SourceIntelligenceRow[]): string {
  const prefix = `ASR-${tier}-`;
  const nums = rows
    .filter((r) => r.businessKey?.startsWith(prefix))
    .map((r) => Number(r.businessKey?.split("-").pop() ?? 0));
  const next = (nums.length ? Math.max(...nums) : 0) + 1;
  return `${prefix}${String(next).padStart(3, "0")}`;
}

export const baeSourceRegistryService = {
  async listSources(): Promise<SourceIntelligenceRow[]> {
    if (USE_FIXTURES) return getFixtureStore();
    const response = await apiClient.get<ApiResponse<SourceIntelligenceRow[]>>(
      BAE_ENDPOINTS.DASHBOARD_SOURCE_INTELLIGENCE
    );
    return response.data;
  },

  async getSourceDetail(id: string): Promise<SourceDetail | null> {
    if (USE_FIXTURES) {
      const { sourceDetailFixture } = await import("../fixtures/source-intelligence");
      const rows = await getFixtureStore();
      const row = rows.find((r) => r.id === id);
      return row ? sourceDetailFixture(row) : null;
    }
    const response = await apiClient.get<ApiResponse<SourceDetail>>(BAE_ENDPOINTS.SOURCE_DETAIL(id));
    return response.data;
  },

  async intakeSource(input: SourceIntakeInput): Promise<SourceIntelligenceRow> {
    if (USE_FIXTURES) {
      const rows = await getFixtureStore();
      const row: SourceIntelligenceRow = {
        id: `fixture-${Date.now()}`,
        businessKey: nextFixtureBusinessKey(input.sourceTier, rows),
        sourceName: input.sourceName,
        sourceType: "OTHER",
        sourceTier: input.sourceTier,
        approvalState: "PROPOSED",
        reliability: Number(input.sourceTier.replace("T", "")) <= 2 ? "PRIMARY" : "HIGH",
        freshness: FreshnessStatus.REVIEW_REQUIRED,
        jurisdiction: input.jurisdiction,
        claimSupport: input.permittedUse ?? "New registry intake"
      };
      rows.unshift(row);
      return row;
    }
    const response = await apiClient.post<ApiResponse<SourceIntelligenceRow>>(
      BAE_ENDPOINTS.SOURCE_INTAKE,
      input
    );
    return response.data;
  },

  async updateSource(id: string, input: SourceUpdateInput): Promise<SourceIntelligenceRow> {
    if (USE_FIXTURES) {
      const rows = await getFixtureStore();
      const index = rows.findIndex((r) => r.id === id);
      if (index === -1) throw new Error("Source not found");
      const current = rows[index]!;
      const updated: SourceIntelligenceRow = {
        ...current,
        sourceName: input.sourceName ?? current.sourceName,
        sourceTier: input.sourceTier ?? current.sourceTier,
        jurisdiction: input.jurisdiction ?? current.jurisdiction,
        approvalState: input.approvalState ?? current.approvalState,
        claimSupport: input.permittedUse ?? current.claimSupport
      };
      rows[index] = updated;
      return updated;
    }
    const response = await apiClient.patch<ApiResponse<SourceIntelligenceRow>>(
      BAE_ENDPOINTS.SOURCE_UPDATE(id),
      input
    );
    return response.data;
  },

  async retireSource(id: string, reason?: string): Promise<void> {
    if (USE_FIXTURES) {
      const rows = await getFixtureStore();
      const index = rows.findIndex((r) => r.id === id);
      if (index === -1) throw new Error("Source not found");
      rows[index] = { ...rows[index]!, approvalState: "RETIRED" };
      return;
    }
    await apiClient.delete<ApiResponse<unknown>>(BAE_ENDPOINTS.SOURCE_RETIRE(id), {
      reason
    });
  }
};
