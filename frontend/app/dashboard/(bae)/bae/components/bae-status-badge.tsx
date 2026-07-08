import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { DashboardStatusLabel } from "@/lib/bae/types/status-labels";

const STATUS_VARIANTS: Partial<
  Record<DashboardStatusLabel, "default" | "secondary" | "destructive" | "outline">
> = {
  "CPA Review Pending": "secondary",
  "Blocked/Error": "destructive",
  Rejected: "destructive",
  "Analytics Active": "default",
  Published: "default",
  Drafting: "secondary"
};

const STATUS_STYLES: Partial<Record<DashboardStatusLabel, string>> = {
  Approved: "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-50",
  Scheduled: "border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-50",
  "Blocked/Error": "border-[#f5c4b8] bg-[#fff0eb] text-[#993C1D] hover:bg-[#fff0eb]",
  Archived: "border-border bg-muted/60 text-muted-foreground hover:bg-muted/60"
};

export function BaeStatusBadge({
  status,
  className
}: {
  status: DashboardStatusLabel | string;
  className?: string;
}) {
  const customStyle = STATUS_STYLES[status as DashboardStatusLabel];
  const variant = STATUS_VARIANTS[status as DashboardStatusLabel] ?? "outline";

  return (
    <Badge
      variant={customStyle ? "outline" : variant}
      className={cn("whitespace-nowrap", customStyle, className)}>
      {status}
    </Badge>
  );
}
