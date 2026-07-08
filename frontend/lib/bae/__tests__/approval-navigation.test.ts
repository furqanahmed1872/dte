import { describe, expect, test } from "bun:test";
import { ApprovalStatus } from "@/lib/bae/types/enums";
import { resolveApprovalsTab } from "@/lib/bae/approval-navigation";

describe("resolveApprovalsTab", () => {
  test("approval pending opens waiting for me", () => {
    expect(
      resolveApprovalsTab({
        approvalStatus: ApprovalStatus.PENDING,
        topicStatus: "APPROVAL_PENDING"
      })
    ).toBe(ApprovalStatus.PENDING);
  });

  test("sent back opens sent back tab", () => {
    expect(
      resolveApprovalsTab({
        approvalStatus: ApprovalStatus.REVISION_REQUIRED,
        topicStatus: "REVISION_REQUIRED"
      })
    ).toBe(ApprovalStatus.REVISION_REQUIRED);
  });
});
