import { Badge } from "@/components/ui/badge";
import { ApprovalStatus } from "@/lib/bae/types/enums";
import { approvalStatusLabel } from "@/lib/bae/approval-copy";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  [ApprovalStatus.APPROVED]:
    "border-[#9FE1CB] bg-[#E1F5EE] text-[#0F6E56] hover:bg-[#E1F5EE]",
  [ApprovalStatus.PENDING]:
    "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-50",
  [ApprovalStatus.REVISION_REQUIRED]:
    "border-amber-200 bg-[#FFF8E1] text-[#854F0B] hover:bg-[#FFF8E1]",
  [ApprovalStatus.REJECTED]:
    "border-[#f5c4b8] bg-[#fff0eb] text-[#993C1D] hover:bg-[#fff0eb]",
  [ApprovalStatus.HOLD]:
    "border-[#F0D090] bg-[#FFF8E1] text-[#854F0B] hover:bg-[#FFF8E1]",
  [ApprovalStatus.ESCALATED]:
    "border-[#C5C0F5] bg-[#EEEDFE] text-[#534AB7] hover:bg-[#EEEDFE]",
  [ApprovalStatus.UNDER_REVIEW]: "border-border bg-muted/60 text-muted-foreground hover:bg-muted/60"
};

export function ApprovalStatusBadge({
  status,
  className
}: {
  status: string;
  className?: string;
}) {
  const style = STATUS_STYLES[status];

  return (
    <Badge variant="outline" className={cn("whitespace-nowrap font-normal", style, className)}>
      {approvalStatusLabel(status)}
    </Badge>
  );
}
