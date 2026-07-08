"use client";

import { AlertTriangleIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle
} from "@/components/ui/drawer";
import type { ApprovalIssue } from "@/lib/bae/types/dashboard.types";
import { formatEnumLabel } from "@/lib/bae/format";

type ApprovalIssuesDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  issues: ApprovalIssue[];
  onGoToItem: (itemId: string) => void;
};

export function ApprovalIssuesDrawer({
  open,
  onOpenChange,
  issues,
  onGoToItem
}: ApprovalIssuesDrawerProps) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>OPEN ISSUES ({issues.length})</DrawerTitle>
        </DrawerHeader>
        <div className="space-y-3 px-4 pb-8">
          {issues.map((issue) => (
            <div
              key={issue.workPacketId}
              className="rounded-lg border-l-[3px] border-[#BA7517] bg-[#FFF8E1] p-4 text-sm">
              <div className="mb-2 flex items-start gap-2 font-medium">
                <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-[#BA7517]" />
                <span>
                  {issue.workPacketId} — {issue.title}
                </span>
              </div>
              <p className="text-muted-foreground mb-1 text-xs uppercase tracking-wide">
                {formatEnumLabel(issue.issueType)}
              </p>
              <p className="mb-1">{issue.description}</p>
              <p className="text-muted-foreground mb-3 text-xs">
                Action needed: {issue.actionNeeded}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="bg-white"
                onClick={() => {
                  onGoToItem(issue.itemId);
                  onOpenChange(false);
                }}>
                Go to item
              </Button>
            </div>
          ))}
        </div>
        <div className="flex justify-center pb-4">
          <DrawerClose asChild>
            <Button variant="ghost">Close</Button>
          </DrawerClose>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

type ApprovalIssuesPillProps = {
  count: number;
  onClick: () => void;
  onDismiss: () => void;
};

export function ApprovalIssuesPill({ count, onClick, onDismiss }: ApprovalIssuesPillProps) {
  if (count <= 0) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full border bg-background px-3 py-1.5 text-xs font-medium shadow-md">
      <span className="flex size-5 items-center justify-center rounded-full bg-[#BA7517] text-[10px] font-bold text-white">
        {count}
      </span>
      <span>{count} Issues</span>
      <span
        role="button"
        tabIndex={0}
        className="text-muted-foreground hover:text-foreground ml-1"
        onClick={(e) => {
          e.stopPropagation();
          onDismiss();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.stopPropagation();
            onDismiss();
          }
        }}>
        ×
      </span>
    </button>
  );
}
