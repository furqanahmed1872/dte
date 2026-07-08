"use client";

import Link from "next/link";
import { ExternalLink, MousePointerClick, TrendingUp } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from "@/components/ui/sheet";
import type { ArticlePerformanceRow } from "@/lib/bae/types/dashboard.types";
import { formatMetricSource } from "@/lib/bae/format";
import { cn } from "@/lib/utils";
import { BAE_DETAIL_SHEET_CLASS } from "./ux/bae-detail-panel.constants";

type ArticleAnalyticsDetailSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  row: ArticlePerformanceRow | null;
  avgCtr?: number;
};

function MetricCard({
  label,
  value,
  hint
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <p className="text-muted-foreground text-xs font-medium">{label}</p>
      <p className="text-primary mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {hint ? <p className="text-muted-foreground mt-1 text-xs">{hint}</p> : null}
    </div>
  );
}

export function ArticleAnalyticsDetailSheet({
  open,
  onOpenChange,
  row,
  avgCtr = 0
}: ArticleAnalyticsDetailSheetProps) {
  const ctrDelta =
    row && avgCtr > 0 ? Math.round((row.clickThroughRate - avgCtr) * 100) / 100 : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className={cn(BAE_DETAIL_SHEET_CLASS)}>
        {row ? (
          <>
            <SheetHeader className="shrink-0 border-b pb-4 pr-12">
              <Badge variant="outline" className="mb-2 w-fit">
                {formatMetricSource(row.platformSource)}
              </Badge>
              <SheetTitle className="text-left text-base leading-snug">
                {row.contentTitle}
              </SheetTitle>
              <SheetDescription className="text-left">
                Website performance for the last reporting period
              </SheetDescription>
            </SheetHeader>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <MetricCard
                  label="Impressions"
                  value={row.impressions.toLocaleString()}
                  hint="Times the article was shown"
                />
                <MetricCard
                  label="Clicks"
                  value={row.clicks.toLocaleString()}
                  hint="Readers who opened the article"
                />
                <MetricCard
                  label="Click-through rate"
                  value={`${row.clickThroughRate}%`}
                  hint={
                    ctrDelta !== null
                      ? ctrDelta >= 0
                        ? `${ctrDelta}% vs list average`
                        : `${Math.abs(ctrDelta)}% below list average`
                      : "Clicks ÷ impressions"
                  }
                />
              </div>

              <div className="rounded-lg border p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                  <TrendingUp className="text-muted-foreground size-4" />
                  Engagement
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Impressions</span>
                    <span className="font-medium tabular-nums">{row.impressions.toLocaleString()}</span>
                  </div>
                  <div className="bg-muted h-2 overflow-hidden rounded-full">
                    <div className="bg-primary/30 h-full w-full" />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Clicks</span>
                    <span className="font-medium tabular-nums">{row.clicks.toLocaleString()}</span>
                  </div>
                  <div className="bg-muted h-2 overflow-hidden rounded-full">
                    <div
                      className="bg-primary h-full rounded-full transition-all"
                      style={{
                        width: `${row.impressions > 0 ? Math.min(100, (row.clicks / row.impressions) * 100) : 0}%`
                      }}
                    />
                  </div>
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <p className="text-sm font-medium">Next steps</p>
                <Button variant="outline" size="sm" className="w-full justify-start" asChild>
                  <Link href={`/dashboard/bae/content-queue?highlight=${encodeURIComponent(row.contentId)}`}>
                    <MousePointerClick className="mr-2 size-4" />
                    Open in Content
                    <ExternalLink className="ml-auto size-3.5 opacity-60" />
                  </Link>
                </Button>
              </div>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
