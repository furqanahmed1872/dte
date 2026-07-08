"use client";

import { ChevronDownIcon } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { LeadStatus } from "@/lib/bae/types/enums";
import {
  formatLeadStatusLabel,
  LEAD_STATUS_ORDER,
  LEAD_STATUS_STYLES
} from "@/lib/bae/crm-status";

type CrmStatusBadgeProps = {
  status: LeadStatus;
  interactive?: boolean;
  onStatusChange?: (status: LeadStatus) => void;
  className?: string;
};

export function CrmStatusBadge({
  status,
  interactive = false,
  onStatusChange,
  className
}: CrmStatusBadgeProps) {
  const badge = (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md border px-2 py-0.5 text-xs font-medium",
        LEAD_STATUS_STYLES[status],
        interactive && "group-hover:pr-1",
        className
      )}>
      {formatLeadStatusLabel(status)}
      {interactive && (
        <ChevronDownIcon className="size-3 opacity-0 transition-opacity group-hover:opacity-100" />
      )}
    </span>
  );

  if (!interactive || !onStatusChange) {
    return badge;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="group" onClick={(e) => e.stopPropagation()}>
          {badge}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-64 overflow-y-auto">
        {LEAD_STATUS_ORDER.map((option) => (
          <DropdownMenuItem
            key={option}
            onClick={(e) => {
              e.stopPropagation();
              onStatusChange(option);
            }}>
            {formatLeadStatusLabel(option)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
