import { apiClient } from "@/lib/api/client";
import { BAE_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  ApprovalActionInput,
  ApprovalCenterRow,
  ApprovalIssue,
  ApprovalReleasePublishResult,
  ApprovalReleaseScheduleIntent
} from "../types/dashboard.types";
import { ApprovalStatus, ClaimSupportStatus } from "../types/enums";
import {
  blocksApprovalForConfidentiality,
  hasBlockingVoiceFlags,
  hasUnresolvedVoiceFlags
} from "../approval-center-helpers";

const USE_FIXTURES = process.env.NEXT_PUBLIC_BAE_USE_FIXTURES === "true";

type ApiResponse<T> = { success: boolean; data: T };

let fixtureStore: ApprovalCenterRow[] | null = null;

function normalizeApprovalRow(row: ApprovalCenterRow): ApprovalCenterRow {
  return {
    ...row,
    fullDraftContent: row.fullDraftContent ?? row.draftExcerpt,
    voiceCheck: row.voiceCheck ?? {
      status: "PASSED",
      summary: "Voice check pending — no flags recorded."
    },
    confidentialityCheck: row.confidentialityCheck ?? {
      status: "CLEAR",
      note: "No client-identifiable information detected"
    }
  };
}

async function getFixtureStore(): Promise<ApprovalCenterRow[]> {
  if (!fixtureStore) {
    const { approvalCenterFixture } = await import("../fixtures/approval-center");
    fixtureStore = structuredClone(approvalCenterFixture);
  }
  return fixtureStore;
}

function nowIso(): string {
  return new Date().toISOString();
}

function appendAudit(
  row: ApprovalCenterRow,
  status: string,
  actor: string,
  note: string
): void {
  row.auditTrail = [...row.auditTrail, { timestamp: nowIso(), status, actor, note }];
}

export function hasBlockedClaims(row: ApprovalCenterRow): boolean {
  return row.claimMap.some((c) => c.status === ClaimSupportStatus.BLOCKED);
}

export function canApproveItem(row: ApprovalCenterRow): {
  allowed: boolean;
  reason?: string;
} {
  if (row.isLocked || row.approvalStatus === ApprovalStatus.REJECTED) {
    return { allowed: false, reason: "Rejected items must re-enter via content queue." };
  }
  if (row.approvalStatus !== ApprovalStatus.PENDING) {
    return { allowed: false, reason: "Only pending items can be approved." };
  }
  if (!row.evidencePacketId) {
    return { allowed: false, reason: "Evidence packet required before approval." };
  }
  if (hasBlockedClaims(row)) {
    return { allowed: false, reason: "Resolve blocked claims first." };
  }
  if (row.sourceFreshness === "STALE") {
    return { allowed: false, reason: "Stale source must be refreshed before approval." };
  }
  if (hasBlockingVoiceFlags(row.voiceCheck)) {
    return { allowed: false, reason: "Acknowledge or resolve voice check flags before approving." };
  }
  if (blocksApprovalForConfidentiality(row.confidentialityCheck)) {
    return { allowed: false, reason: "Confidentiality flag must be resolved before approving." };
  }
  return { allowed: true };
}

function resetApprovalIfContentChanged(
  row: ApprovalCenterRow,
  fields: Partial<Pick<ApprovalCenterRow, "draftExcerpt" | "destinationUrl" | "claimMap">>
): void {
  if (row.approvalStatus !== ApprovalStatus.APPROVED) return;

  const changed =
    (fields.draftExcerpt !== undefined && fields.draftExcerpt !== row.draftExcerpt) ||
    (fields.destinationUrl !== undefined && fields.destinationUrl !== row.destinationUrl) ||
    (fields.claimMap !== undefined && JSON.stringify(fields.claimMap) !== JSON.stringify(row.claimMap));

  if (!changed) return;

  row.approvalStatus = ApprovalStatus.PENDING;
  row.approvalRecord = undefined;
  row.modifiedAfterApproval = true;
  appendAudit(row, "APPROVAL RESET", "System", "Content modified after approval — re-approval required");
}

async function applyAction(
  id: string,
  input: ApprovalActionInput,
  actorName: string
): Promise<ApprovalCenterRow> {
  if (!USE_FIXTURES) {
    const response = await apiClient.post<ApiResponse<ApprovalCenterRow>>(
      BAE_ENDPOINTS.APPROVAL_ACTION(id),
      input
    );
    return normalizeApprovalRow(response.data);
  }

  const rows = await getFixtureStore();
  const index = rows.findIndex((r) => r.id === id);
  if (index === -1) throw new Error("Approval item not found");

  const row = { ...rows[index]! };

  switch (input.action) {
    case "approve": {
      const gate = canApproveItem(row);
      if (!gate.allowed) throw new Error(gate.reason ?? "Cannot approve");

      row.approvalStatus = ApprovalStatus.APPROVED;
      row.modifiedAfterApproval = false;
      row.approvalRecord = {
        approver: actorName,
        timestamp: nowIso(),
        versionApproved: row.versionNumber,
        workPacketId: row.workPacketId
      };
      appendAudit(
        row,
        "APPROVED",
        actorName,
        `${actorName} — v${row.versionNumber} — timestamp recorded`
      );
      break;
    }
    case "revision":
      row.approvalStatus = ApprovalStatus.REVISION_REQUIRED;
      row.revisionNote = input.revisionNote;
      appendAudit(
        row,
        "REVISION REQUIRED",
        actorName,
        input.revisionNote ?? "Revision requested"
      );
      break;
    case "hold":
      row.approvalStatus = ApprovalStatus.HOLD;
      appendAudit(row, "HELD", actorName, "Item held — will not schedule until released");
      break;
    case "reject":
      row.approvalStatus = ApprovalStatus.REJECTED;
      row.isLocked = true;
      appendAudit(
        row,
        "REJECTED",
        actorName,
        [input.rejectReason, input.rejectDetail].filter(Boolean).join(" — ")
      );
      break;
    case "escalate":
      row.approvalStatus = ApprovalStatus.ESCALATED;
      appendAudit(row, "ESCALATED", actorName, "Escalated — flagged for senior review");
      break;
    case "release": {
      if (
        row.approvalStatus !== ApprovalStatus.HOLD &&
        row.approvalStatus !== ApprovalStatus.ESCALATED
      ) {
        throw new Error("Only held or escalated items can be released");
      }
      row.approvalStatus = ApprovalStatus.PENDING;
      appendAudit(row, "RELEASED", actorName, "Item released — returned to pending review queue");
      break;
    }
    case "acknowledge_voice": {
      const flags = row.voiceCheck.flags ?? [];
      if (!flags.length) throw new Error("No voice check flags to acknowledge");
      const now = nowIso();
      row.voiceCheck = {
        ...row.voiceCheck,
        flags: flags.map((flag) => ({
          ...flag,
          acknowledgedAt: flag.acknowledgedAt ?? now
        }))
      };
      row.openIssues = row.openIssues.filter(
        (issue) => issue.description !== "Voice check has unresolved flags"
      );
      appendAudit(
        row,
        "VOICE_ACKNOWLEDGED",
        actorName,
        `${actorName} acknowledged ${flags.length} voice flag(s)`
      );
      break;
    }
  }

  rows[index] = row;
  return row;
}

export const baeApprovalService = {
  async listApprovals(): Promise<ApprovalCenterRow[]> {
    if (USE_FIXTURES) return getFixtureStore();
    const response = await apiClient.get<ApiResponse<ApprovalCenterRow[]>>(
      BAE_ENDPOINTS.DASHBOARD_APPROVALS
    );
    return response.data.map(normalizeApprovalRow);
  },

  async performAction(
    id: string,
    input: ApprovalActionInput,
    actorName: string
  ): Promise<ApprovalCenterRow> {
    return applyAction(id, input, actorName);
  },

  async releasePublish(id: string): Promise<ApprovalReleasePublishResult> {
    if (USE_FIXTURES) {
      await applyAction(id, { action: "approve" }, "Fixture User");
      const { platformPacksFixture } = await import("../fixtures/platform-packs");
      const pack =
        platformPacksFixture.find((p) => p.contentId === id) ?? platformPacksFixture[0];
      return {
        contentAssetId: id,
        platformPackId: pack.id,
        papIngestId: "fixture-ingest",
        platformPostUrl: pack.platformUrl ?? "https://peachstatecpa.com/blog/fixture",
        publishStatus: "PUBLISHED",
        topicStatus: null
      };
    }
    const response = await apiClient.post<ApiResponse<ApprovalReleasePublishResult>>(
      BAE_ENDPOINTS.APPROVAL_RELEASE_PUBLISH(id),
      {}
    );
    return response.data;
  },

  async releaseScheduleIntent(id: string): Promise<ApprovalReleaseScheduleIntent> {
    if (USE_FIXTURES) {
      const row = await applyAction(id, { action: "approve" }, "Fixture User");
      const { platformPacksFixture } = await import("../fixtures/platform-packs");
      const pack =
        platformPacksFixture.find((p) => p.contentId === id) ?? platformPacksFixture[0];
      return {
        contentAssetId: row.id,
        platformPackId: pack.id,
        platformName: row.platform,
        contentTitle: row.contentTitle
      };
    }
    const response = await apiClient.post<ApiResponse<ApprovalReleaseScheduleIntent>>(
      BAE_ENDPOINTS.APPROVAL_RELEASE_SCHEDULE(id),
      {}
    );
    return response.data;
  },

  async refreshApprovalRow(id: string): Promise<ApprovalCenterRow> {
    const rows = await this.listApprovals();
    const row = rows.find((r) => r.id === id);
    if (!row) throw new Error("Approval item not found after release");
    return row;
  },

  async bulkApprove(ids: string[], actorName: string): Promise<ApprovalCenterRow[]> {
    const results: ApprovalCenterRow[] = [];
    for (const id of ids) {
      results.push(await applyAction(id, { action: "approve" }, actorName));
    }
    return results;
  },

  async bulkHold(ids: string[], actorName: string): Promise<ApprovalCenterRow[]> {
    const results: ApprovalCenterRow[] = [];
    for (const id of ids) {
      results.push(await applyAction(id, { action: "hold" }, actorName));
    }
    return results;
  },

  collectOpenIssues(rows: ApprovalCenterRow[]): ApprovalIssue[] {
    const map = new Map<string, ApprovalIssue>();
    for (const row of rows) {
      for (const issue of row.openIssues) {
        map.set(issue.workPacketId, issue);
      }
    }
    return [...map.values()];
  },

  resetApprovalIfContentChanged
};
