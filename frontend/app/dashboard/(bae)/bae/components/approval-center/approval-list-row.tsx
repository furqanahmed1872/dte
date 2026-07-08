"use client";

import { Checkbox } from "@/components/ui/checkbox";
import type { ApprovalCenterRow } from "@/lib/bae/types/dashboard.types";
import { ApprovalStatus } from "@/lib/bae/types/enums";
import { approvalListSubtitle } from "@/lib/bae/approval-copy";
import { cn } from "@/lib/utils";
import { ApprovalStatusBadge } from "./approval-status-badge";

type ApprovalListRowProps = {
  row: ApprovalCenterRow;
  selected: boolean;
  active: boolean;
  showCheckbox: boolean;
  onSelectChange?: (checked: boolean) => void;
  onClick: () => void;
};

export function ApprovalListRow({
  row,
  selected,
  active,
  showCheckbox,
  onSelectChange,
  onClick
}: ApprovalListRowProps) {
  const isPending = row.approvalStatus === ApprovalStatus.PENDING;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className={cn(
        "hover:bg-muted/40 flex cursor-pointer items-center gap-3 rounded-xl border bg-white px-4 py-3 transition-colors",
        active && "border-[#0F6E56] bg-[#E1F5EE]/40 ring-1 ring-[#9FE1CB]",
        !active && row.modifiedAfterApproval && "border-amber-300"
      )}>
      {showCheckbox && isPending ? (
        <Checkbox
          checked={selected}
          onClick={(e) => e.stopPropagation()}
          onCheckedChange={(v) => onSelectChange?.(v === true)}
          className="shrink-0"
        />
      ) : (
        <span className="size-4 shrink-0" />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm leading-snug font-medium">{row.contentTitle}</p>
          <ApprovalStatusBadge status={row.approvalStatus} className="shrink-0 text-[11px]" />
        </div>
        <p className="text-muted-foreground text-xs">
          {approvalListSubtitle(row.platform)}
        </p>
      </div>
    </div>
  );
}
