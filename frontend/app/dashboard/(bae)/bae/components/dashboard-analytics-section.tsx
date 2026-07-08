"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ArticlePerformanceRow, AnalyticsQualityIssue, KpiMetric } from "@/lib/bae/types/dashboard.types";
import { baeDashboardService } from "@/lib/bae/services/bae-dashboard.service";
import { formatEnumLabel, formatMetricName, formatMetricSource, formatSnapshotPeriod } from "@/lib/bae/format";
import { BAE_TABLE_CLASS, BaeTableCell } from "./bae-table";
import { DashboardCardGridSkeleton, DashboardTableSkeleton } from "@/components/ui/dashboard-loading";
import { Badge } from "@/components/ui/badge";
import { ArticleAnalyticsDetailSheet } from "./article-analytics-detail-sheet";
import { cn } from "@/lib/utils";

function formatMetricValue(kpi: KpiMetric): string {
  if (kpi.metricName.includes("rate")) {
    return `${kpi.metricValue}%`;
  }
  return kpi.metricValue.toLocaleString();
}

export function DashboardAnalyticsSection({ compact = false }: { compact?: boolean }) {
  const [kpis, setKpis] = useState<KpiMetric[]>([]);
  const [articles, setArticles] = useState<ArticlePerformanceRow[]>([]);
  const [qualityIssues, setQualityIssues] = useState<AnalyticsQualityIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    setLoading(true);
    baeDashboardService
      .getAnalyticsDashboard()
      .then(({ kpis: kpiData, articleBreakdown, qualityIssues: issues }) => {
        setKpis(compact ? kpiData.slice(0, 6) : kpiData);
        setArticles(compact ? articleBreakdown.slice(0, 5) : articleBreakdown);
        setQualityIssues(issues);
      })
      .finally(() => setLoading(false));
  }, [compact]);

  const avgCtr = useMemo(() => {
    if (!articles.length) return 0;
    const total = articles.reduce((sum, row) => sum + row.clickThroughRate, 0);
    return Math.round((total / articles.length) * 100) / 100;
  }, [articles]);

  const selectedRow = selectedId ? articles.find((row) => row.contentId === selectedId) ?? null : null;

  function openRow(row: ArticlePerformanceRow) {
    setSelectedId(row.contentId);
    setSheetOpen(true);
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <DashboardCardGridSkeleton cards={6} className="sm:grid-cols-2 lg:grid-cols-3" />
        <DashboardTableSkeleton rows={5} columns={5} showFilterBar={false} />
      </div>
    );
  }

  return (
    <>
      <div id="analytics" className="scroll-mt-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold">Analytics</h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Reach, engagement, and content quality signals from the last reporting period.
          </p>
        </div>

        {qualityIssues.length > 0 ? (
          <div className="space-y-2">
            {qualityIssues.map((issue) => (
              <div
                key={issue.id}
                className="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-amber-950">{issue.title}</p>
                  <Badge variant="outline" className="text-[10px]">
                    {formatEnumLabel(issue.severity)}
                  </Badge>
                </div>
                <p className="text-muted-foreground mt-1 text-xs">{issue.description}</p>
              </div>
            ))}
          </div>
        ) : null}

        {kpis.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {kpis.map((kpi) => (
              <Card key={kpi.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-muted-foreground text-xs font-medium">
                    {formatEnumLabel(kpi.category)}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-primary text-2xl font-semibold">{formatMetricValue(kpi)}</p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {formatMetricName(kpi.metricName)}
                    {kpi.snapshotPeriod ? ` · ${formatSnapshotPeriod(kpi.snapshotPeriod)}` : ""}
                    {kpi.metricSource ? ` · ${formatMetricSource(kpi.metricSource)}` : ""}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">No analytics KPIs yet.</p>
        )}

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              {compact ? "Top articles" : "Content performance"}
            </CardTitle>
            <p className="text-muted-foreground text-xs font-normal">
              Click a row to open performance details
            </p>
          </CardHeader>
          <CardContent>
            <Table className={BAE_TABLE_CLASS}>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[38%]">Article</TableHead>
                  <TableHead className="w-28">Source</TableHead>
                  <TableHead className="w-24 text-right">Impressions</TableHead>
                  <TableHead className="w-24 text-right">Clicks</TableHead>
                  <TableHead className="w-24 text-right">CTR</TableHead>
                  <TableHead className="w-8" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {articles.length ? (
                  articles.map((row) => (
                    <TableRow
                      key={row.contentId}
                      className={cn(
                        "cursor-pointer transition-colors hover:bg-muted/50",
                        selectedId === row.contentId && sheetOpen && "bg-muted/40"
                      )}
                      onClick={() => openRow(row)}
                    >
                      <BaeTableCell truncate className="font-medium">
                        {row.contentTitle}
                      </BaeTableCell>
                      <BaeTableCell className="whitespace-nowrap text-xs">
                        {formatMetricSource(row.platformSource)}
                      </BaeTableCell>
                      <BaeTableCell className="text-right tabular-nums">
                        {row.impressions.toLocaleString()}
                      </BaeTableCell>
                      <BaeTableCell className="text-right tabular-nums">
                        {row.clicks.toLocaleString()}
                      </BaeTableCell>
                      <BaeTableCell className="text-right tabular-nums">
                        {row.clickThroughRate}%
                      </BaeTableCell>
                      <BaeTableCell className="text-muted-foreground w-8 pr-3">
                        <ChevronRight className="size-4" />
                      </BaeTableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="text-muted-foreground h-20 text-center text-sm">
                      No blog analytics in the last 7 days.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <ArticleAnalyticsDetailSheet
        open={sheetOpen}
        onOpenChange={(open) => {
          setSheetOpen(open);
          if (!open) setSelectedId(null);
        }}
        row={selectedRow}
        avgCtr={avgCtr}
      />
    </>
  );
}
