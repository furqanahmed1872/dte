"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { RegistryTableFilter, SourceRegistryPanel } from "@/lib/bae/types/dashboard.types";
import { baeDashboardService } from "@/lib/bae/services/bae-dashboard.service";
import { SourceTier } from "@/lib/bae/types/enums";
import { cn } from "@/lib/utils";

const SOURCE_INTELLIGENCE_PANEL_IDS = [
  "approved-sources",
  "source-freshness",
  "approval-queue",
  "ges-reliance-warnings",
  "runtime-packet-audit"
] as const;

const COMMAND_CENTER_PANEL_IDS = [
  "approved-sources",
  "source-freshness",
  "topic-candidates",
  "approval-queue",
  "published-assets",
  "ges-reliance-warnings"
] as const;

const TIER_COUNT = Object.values(SourceTier).length;

function severityClass(severity?: SourceRegistryPanel["severity"]) {
  if (severity === "danger") return "border-destructive/50";
  if (severity === "warning") return "border-amber-500/50";
  return "";
}

type SourceRegistryPanelsProps = {
  compact?: boolean;
  variant?: "sources" | "command-center";
  activePanelId?: string | null;
  onFilterSelect?: (filterKey: RegistryTableFilter, panel: SourceRegistryPanel) => void;
};

export function SourceRegistryPanels({
  compact = false,
  variant = "command-center",
  activePanelId = null,
  onFilterSelect
}: SourceRegistryPanelsProps) {
  const [panels, setPanels] = useState<SourceRegistryPanel[]>([]);
  const [tierCounts, setTierCounts] = useState<Record<string, number>>({});

  const allowedIds = useMemo(
    () =>
      variant === "sources"
        ? new Set<string>(SOURCE_INTELLIGENCE_PANEL_IDS)
        : new Set<string>(COMMAND_CENTER_PANEL_IDS),
    [variant]
  );

  useEffect(() => {
    baeDashboardService.getSourceRegistryPanels().then((all) => {
      setPanels(all.filter((p) => allowedIds.has(p.id)));
    });
    if (variant === "sources") {
      baeDashboardService.getTierDistribution().then(setTierCounts);
    }
  }, [allowedIds, variant]);

  if (!panels.length) {
    return <p className="text-muted-foreground text-sm">Loading source registry panels...</p>;
  }

  const tierTotal = Object.values(tierCounts).reduce((sum, n) => sum + n, 0);
  const interactive = variant === "sources" && !!onFilterSelect;

  function handlePanelClick(panel: SourceRegistryPanel) {
    if (!onFilterSelect) return;
    const defaultFilter = (panel.breakdown?.[0]?.filterKey ?? "all") as RegistryTableFilter;
    onFilterSelect(defaultFilter, panel);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold">
            {variant === "sources" ? "Source health" : "Sources overview"}
          </h2>
          {variant === "sources" ? (
            <p className="text-muted-foreground mt-0.5 text-xs">
              Click a card to filter the registry table or open the runtime audit log.
            </p>
          ) : null}
        </div>
        {compact ? (
          <Button variant="link" size="sm" asChild className="h-auto p-0">
            <Link href="/dashboard/bae/topics?tab=sources">View all sources</Link>
          </Button>
        ) : null}
      </div>

      <div
        className={cn(
          "grid grid-cols-1 gap-4 sm:grid-cols-2",
          variant === "sources" ? "lg:grid-cols-3 xl:grid-cols-5" : "lg:grid-cols-3"
        )}
      >
        {panels.map((panel) => {
          const isActive = activePanelId === panel.id;
          return (
            <Card
              key={panel.id}
              role={interactive ? "button" : undefined}
              tabIndex={interactive ? 0 : undefined}
              onClick={interactive ? () => handlePanelClick(panel) : undefined}
              onKeyDown={
                interactive
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handlePanelClick(panel);
                      }
                    }
                  : undefined
              }
              className={cn(
                severityClass(panel.severity),
                interactive && "cursor-pointer transition-colors hover:bg-muted/30",
                isActive && "border-primary"
              )}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm font-medium leading-snug">{panel.title}</CardTitle>
                  <Badge variant="secondary">{panel.count}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-xs leading-relaxed">{panel.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {variant === "sources" && tierTotal > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              Registry tiers ({TIER_COUNT} levels: T0–T7)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-muted-foreground text-xs tabular-nums">
              {Object.values(SourceTier)
                .map((tier) => `${tier}: ${tierCounts[tier] ?? 0}`)
                .join("  ·  ")}
            </p>
            <p className="text-muted-foreground text-xs">
              {tierTotal} classified sources. T0 = client evidence; T1 = primary tax authority; T5–T7 =
              news, framing, and platform governance.
            </p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
