import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatEnumLabel } from "@/lib/bae/format";
import type { RiskLevel } from "@/lib/bae/types/enums";

const RISK_STYLES: Partial<Record<RiskLevel, string>> = {
  LOW: "border-[#9fd4c4] bg-[#e8f5f0] text-[#0F6E56]",
  MODERATE: "border-[#f0d78a] bg-[#FFF8E1] text-[#BA7517]",
  HIGH: "border-[#f5c4b8] bg-[#fff0eb] text-[#993C1D]"
};

export function RiskLevelPill({
  riskLevel,
  className
}: {
  riskLevel: RiskLevel | null | undefined;
  className?: string;
}) {
  if (!riskLevel) {
    return <span className="text-muted-foreground text-sm">—</span>;
  }

  return (
    <Badge
      variant="outline"
      className={cn("whitespace-nowrap", RISK_STYLES[riskLevel], className)}>
      {formatEnumLabel(riskLevel)}
    </Badge>
  );
}
