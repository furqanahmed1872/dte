"use client";

import {
  Sheet,
  SheetContent,
} from "@/components/ui/sheet";
import type { ApprovalCenterRow, ApprovalRejectReason, PlatformPackRow } from "@/lib/bae/types/dashboard.types";
import { ApprovalDetailPanel } from "./approval-detail-panel";
import { BAE_DETAIL_SHEET_CLASS } from "../ux/bae-detail-panel.constants";
import { cn } from "@/lib/utils";

type ApprovalDetailSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  row: ApprovalCenterRow | null;
  selected: boolean;
  pack: PlatformPackRow | null;
  onSelectChange: (checked: boolean) => void;
  onAction: (
    id: string,
    action:
      | "approve"
      | "revision"
      | "hold"
      | "reject"
      | "escalate"
      | "release"
      | "acknowledge_voice",
    payload?: { revisionNote?: string; rejectReason?: ApprovalRejectReason; rejectDetail?: string }
  ) => Promise<void>;
  onPublish: (id: string) => Promise<void>;
  onSchedule: (id: string, scheduledAt: string) => Promise<void>;
  onRowUpdated: (row: ApprovalCenterRow) => void;
  onPackSaved: () => Promise<void>;
};

/** Same half-screen slide-over panel used on Drafts, Review, etc. */
export function ApprovalDetailSheet({
  open,
  onOpenChange,
  row,
  selected,
  pack,
  onSelectChange,
  onAction,
  onPublish,
  onSchedule,
  onRowUpdated,
  onPackSaved
}: ApprovalDetailSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className={cn(BAE_DETAIL_SHEET_CLASS, "h-full")}>
        {row ? (
          <ApprovalDetailPanel
            key={row.id}
            row={row}
            selected={selected}
            pack={pack}
            onSelectChange={onSelectChange}
            onAction={onAction}
            onPublish={onPublish}
            onSchedule={onSchedule}
            onRowUpdated={onRowUpdated}
            onPackSaved={onPackSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
