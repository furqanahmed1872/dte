"use client";

import { SearchIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type ApprovalFilters = {
  status: string;
  platform: string;
  claimSensitivity: string;
  submitted: string;
  search: string;
  sort: string;
};

export const defaultApprovalFilters: ApprovalFilters = {
  status: "PENDING",
  platform: "all",
  claimSensitivity: "all",
  submitted: "all",
  search: "",
  sort: "oldest"
};

type ApprovalFilterBarProps = {
  filters: ApprovalFilters;
  onChange: (filters: ApprovalFilters) => void;
  counts?: { waiting: number; approved: number; sentBack: number; all: number };
};

const QUICK_FILTERS = [
  { value: "PENDING", label: "Waiting for me" },
  { value: "APPROVED", label: "Approved" },
  { value: "REVISION_REQUIRED", label: "Sent back" },
  { value: "all", label: "Everything" }
] as const;

export function ApprovalFilterBar({ filters, onChange, counts }: ApprovalFilterBarProps) {
  const set = (partial: Partial<ApprovalFilters>) => onChange({ ...filters, ...partial });

  return (
    <div className="space-y-3">
      <p className="text-muted-foreground text-sm">
        Tap an article to read it, then say if it can go on the website.
      </p>

      <div className="flex flex-wrap gap-2">
        {QUICK_FILTERS.map((item) => {
          const active = filters.status === item.value;
          const count =
            item.value === "PENDING"
              ? counts?.waiting
              : item.value === "APPROVED"
                ? counts?.approved
                : item.value === "REVISION_REQUIRED"
                  ? counts?.sentBack
                  : counts?.all;

          return (
            <Button
              key={item.value}
              type="button"
              size="sm"
              variant={active ? "default" : "outline"}
              className={cn(
                "h-9 rounded-full px-4",
                active && "bg-neutral-900 text-white hover:bg-neutral-800"
              )}
              onClick={() => set({ status: item.value })}>
              {item.label}
              {count !== undefined ? ` (${count})` : null}
            </Button>
          );
        })}
      </div>

      <div className="relative max-w-md">
        <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input
          className="h-10 pl-9"
          placeholder="Search by title..."
          value={filters.search}
          onChange={(e) => set({ search: e.target.value })}
        />
      </div>
    </div>
  );
}

export function filterApprovalRows<
  T extends {
    contentTitle: string;
    approvalStatus: string;
    platform: string;
    claimSensitivity: string;
    submittedAt: string;
    workPacketId: string;
  }
>(rows: T[], filters: ApprovalFilters): T[] {
  let result = rows.filter((row) => {
    if (filters.status !== "all" && row.approvalStatus !== filters.status) return false;
    if (filters.platform !== "all" && row.platform !== filters.platform) return false;
    if (filters.claimSensitivity !== "all" && row.claimSensitivity !== filters.claimSensitivity)
      return false;
    if (filters.search && !row.contentTitle.toLowerCase().includes(filters.search.toLowerCase()))
      return false;

    if (filters.submitted !== "all") {
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      const submitted = new Date(row.submittedAt);
      if (filters.submitted === "today" && submitted < startOfToday) return false;
      if (filters.submitted === "week" && submitted < weekAgo) return false;
      if (filters.submitted === "month" && submitted < monthAgo) return false;
    }
    return true;
  });

  result = [...result].sort((a, b) => {
    switch (filters.sort) {
      case "newest":
        return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
      case "sensitivity": {
        const order = ["ESCALATION_REQUIRED", "CRITICAL", "HIGH", "MODERATE", "LOW"];
        return order.indexOf(a.claimSensitivity) - order.indexOf(b.claimSensitivity);
      }
      case "workPacket":
        return a.workPacketId.localeCompare(b.workPacketId);
      case "oldest":
      default:
        return new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime();
    }
  });

  return result;
}
