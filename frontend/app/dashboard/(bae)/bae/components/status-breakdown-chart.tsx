"use client";

import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig
} from "@/components/ui/chart";
import type { StatusBreakdownItem } from "@/lib/bae/types/dashboard.types";
import type { DashboardStatusLabel } from "@/lib/bae/types/status-labels";
import { baeDashboardService } from "@/lib/bae/services/bae-dashboard.service";

const STATUS_COLORS: Partial<Record<DashboardStatusLabel, string>> = {
  "New Topic": "var(--chart-4)",
  "Research Needed": "var(--chart-4)",
  "Ready for Strategy": "var(--chart-4)",
  Drafting: "var(--chart-3)",
  "Draft Ready": "var(--chart-3)",
  "Source Review": "var(--chart-5)",
  "Pre-publish review": "var(--chart-5)",
  "CPA Review Pending": "var(--chart-5)",
  Approved: "var(--chart-2)",
  Scheduled: "var(--chart-2)",
  Published: "var(--chart-2)",
  "Analytics Active": "var(--chart-2)",
  "Optimization Candidate": "var(--chart-1)",
  Archived: "var(--muted-foreground)",
  Rejected: "var(--destructive)",
  "Blocked/Error": "var(--destructive)"
};

const chartConfig = {
  count: { label: "Items", color: "var(--chart-1)" }
} satisfies ChartConfig;

function statusColor(label: DashboardStatusLabel) {
  return STATUS_COLORS[label] ?? "var(--chart-1)";
}

type ChartRow = StatusBreakdownItem & { fill: string };

export function StatusBreakdownChart() {
  const [data, setData] = useState<StatusBreakdownItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    baeDashboardService
      .getStatusBreakdown()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  const chartData = useMemo<ChartRow[]>(
    () =>
      data
        .filter((item) => item.count > 0)
        .map((item) => ({
          ...item,
          fill: statusColor(item.label)
        })),
    [data]
  );

  const totalItems = useMemo(
    () => chartData.reduce((sum, item) => sum + item.count, 0),
    [chartData]
  );

  const chartHeight = Math.max(160, chartData.length * 52 + 32);

  if (loading) {
    return (
      <Card role="status" aria-busy="true" aria-label="Loading chart">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-2 h-4 w-56" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-48 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">Pipeline by status</CardTitle>
        {chartData.length > 0 ? (
          <CardDescription>
            {totalItems} {totalItems === 1 ? "item" : "items"} across {chartData.length} active
            statuses
          </CardDescription>
        ) : null}
      </CardHeader>
      <CardContent>
        {!chartData.length ? (
          <p className="text-muted-foreground text-sm">No active pipeline items to display.</p>
        ) : (
          <ChartContainer config={chartConfig} className="aspect-auto w-full" style={{ height: chartHeight }}>
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ left: 4, right: 28, top: 4, bottom: 4 }}
              barCategoryGap="28%">
              <CartesianGrid horizontal={false} strokeDasharray="3 3" />
              <YAxis
                dataKey="label"
                type="category"
                width={148}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12 }}
              />
              <XAxis
                type="number"
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                domain={[0, "dataMax + 1"]}
              />
              <ChartTooltip
                cursor={{ fill: "hsl(var(--muted))", opacity: 0.35 }}
                content={<ChartTooltipContent nameKey="label" />}
              />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} maxBarSize={28}>
                {chartData.map((entry) => (
                  <Cell key={entry.label} fill={entry.fill} />
                ))}
                <LabelList
                  dataKey="count"
                  position="right"
                  className="fill-foreground text-xs font-medium"
                />
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
