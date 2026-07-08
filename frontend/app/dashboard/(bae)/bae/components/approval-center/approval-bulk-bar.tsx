"use client";

import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

type ApprovalBulkBarProps = {
  count: number;
  onApproveAll: () => void;
  onClear: () => void;
};

export function ApprovalBulkBar({ count, onApproveAll, onClear }: ApprovalBulkBarProps) {
  const { state, isMobile } = useSidebar();

  if (count < 2) return null;

  return (
    <div
      className={cn(
        "fixed bottom-0 right-0 z-40 border-t bg-background/95 px-4 py-3 shadow-lg backdrop-blur transition-[left] duration-200 ease-linear supports-[backdrop-filter]:bg-background/80",
        isMobile
          ? "left-0"
          : state === "collapsed"
            ? "left-[calc(var(--sidebar-width-icon)+var(--spacing)*6+var(--spacing)*2)]"
            : "left-[var(--sidebar-width)]"
      )}>
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium">
          {count} article{count === 1 ? "" : "s"} selected
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" className="bg-[#0F6E56] hover:bg-[#0d5c48]" onClick={onApproveAll}>
            Publish all {count}
          </Button>
          <Button size="sm" variant="ghost" onClick={onClear}>
            Clear
          </Button>
        </div>
      </div>
    </div>
  );
}
