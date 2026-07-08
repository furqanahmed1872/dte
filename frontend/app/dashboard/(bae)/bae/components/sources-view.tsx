"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type {
  RegistryTableFilter,
  RuntimeAuditData,
  SourceDetail,
  SourceIntelligenceRow,
  SourceRegistryPanel
} from "@/lib/bae/types/dashboard.types";
import { baeDashboardService } from "@/lib/bae/services/bae-dashboard.service";
import { applyRegistryFilter, REGISTRY_FILTER_LABELS } from "@/lib/bae/registry-filters";
import { formatEnumLabel, formatFreshnessLabel, formatFreshnessTitle } from "@/lib/bae/format";
import { SourceRegistryPanels } from "./source-registry-panels";
import { SourceDetailSheet } from "./source-detail-sheet";
import { RegistryAuditSheet } from "./registry-audit-sheet";
import { BAE_TABLE_CLASS, BaeTableCell } from "./bae-table";
import { cn } from "@/lib/utils";
import { DashboardTableSkeleton } from "@/components/ui/dashboard-loading";

const PAGE_SIZE = 20;
const TIERS = ["ALL", "T0", "T1", "T2", "T3", "T4", "T5", "T6", "T7"] as const;

function freshnessVariant(freshness: string): "default" | "secondary" | "destructive" | "outline" {
  if (freshness === "STALE" || freshness === "REVIEW_REQUIRED") return "destructive";
  if (freshness === "AGING") return "secondary";
  return "outline";
}

export function SourcesView() {
  const [rows, setRows] = useState<SourceIntelligenceRow[]>([]);
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<string>("ALL");
  const [registryFilter, setRegistryFilter] = useState<RegistryTableFilter>("all");
  const [activePanelId, setActivePanelId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<SourceDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditData, setAuditData] = useState<RuntimeAuditData | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    baeDashboardService
      .getSourceIntelligence()
      .then(setRows)
      .finally(() => setLoading(false));
  }, []);

  async function handlePanelFilter(filterKey: RegistryTableFilter, panel: SourceRegistryPanel) {
    setActivePanelId(panel.id);
    if (panel.action === "open-audit-sheet" || filterKey === "runtime-audit") {
      setAuditOpen(true);
      setAuditLoading(true);
      setAuditData(null);
      const data = await baeDashboardService.getRuntimeAudit();
      setAuditData(data);
      setAuditLoading(false);
      return;
    }
    setRegistryFilter(filterKey);
    setPage(0);
  }

  function clearRegistryFilter() {
    setRegistryFilter("all");
    setActivePanelId(null);
    setPage(0);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const registryRows = applyRegistryFilter(rows, registryFilter);
    return registryRows.filter((row) => {
      if (tierFilter !== "ALL" && row.sourceTier !== tierFilter) return false;
      if (!q) return true;
      const haystack = [
        row.sourceName,
        row.businessKey ?? "",
        row.jurisdiction,
        row.sourceType,
        row.approvalState ?? ""
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [rows, search, tierFilter, registryFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  useEffect(() => {
    setPage(0);
  }, [search, tierFilter, registryFilter]);

  async function openDetail(id: string) {
    setSelectedId(id);
    setSheetOpen(true);
    setDetailLoading(true);
    setDetail(null);
    const data = await baeDashboardService.getSourceDetail(id);
    setDetail(data);
    setDetailLoading(false);
  }

  const showGesCitationsNotice = registryFilter === "ges-citations";

  return (
    <div className="space-y-8">
      <SourceRegistryPanels
        variant="sources"
        activePanelId={activePanelId}
        onFilterSelect={handlePanelFilter}
      />

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Source registry</CardTitle>
          <CardDescription>
            {rows.length} classified sources — click a row for permitted use, URLs, and fetch history.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {registryFilter !== "all" ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="gap-1 pr-1">
                Filter: {REGISTRY_FILTER_LABELS[registryFilter]}
                <button
                  type="button"
                  onClick={clearRegistryFilter}
                  className="hover:bg-muted ml-1 rounded p-0.5"
                  aria-label="Clear filter"
                >
                  <X className="size-3" />
                </button>
              </Badge>
              <span className="text-muted-foreground text-sm">{filtered.length} matching</span>
            </div>
          ) : null}

          {showGesCitationsNotice ? (
            <div className="bg-muted/50 rounded-md border p-3 text-sm">
              <p className="font-medium">Unsupported citations live in the evidence layer</p>
              <p className="text-muted-foreground mt-1 text-xs">
                GES reliance warnings = stale sources ({rows.filter((r) => ["STALE", "REVIEW_REQUIRED", "AGING"].includes(r.freshness)).length}) + unsupported citations in{" "}
                <code className="text-xs">citation_records</code>. Citation rows are not shown in this
                registry table — review them under Approvals when that workflow is wired.
              </p>
            </div>
          ) : null}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative max-w-sm flex-1">
              <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input
                placeholder="Search by name, ASR ID, jurisdiction..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={tierFilter} onValueChange={setTierFilter}>
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue placeholder="Tier" />
              </SelectTrigger>
              <SelectContent>
                {TIERS.map((tier) => (
                  <SelectItem key={tier} value={tier}>
                    {tier === "ALL" ? "All tiers" : tier}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <DashboardTableSkeleton rows={8} columns={6} showFilterBar={false} />
          ) : (
          <>
          <Table className={BAE_TABLE_CLASS}>
            <TableHeader>
              <TableRow>
                <TableHead className="w-28">ASR ID</TableHead>
                <TableHead className="min-w-[200px]">Source</TableHead>
                <TableHead className="w-16">Tier</TableHead>
                <TableHead className="w-28">Approval</TableHead>
                <TableHead className="w-20">Freshness</TableHead>
                <TableHead className="w-28">Jurisdiction</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((row) => (
                <TableRow
                  key={row.id}
                  className={cn(
                    "cursor-pointer transition-colors hover:bg-muted/50",
                    selectedId === row.id && sheetOpen && "bg-muted/40",
                    row.approvalState !== "APPROVED" && "bg-amber-500/5"
                  )}
                  onClick={() => openDetail(row.id)}
                >
                  <BaeTableCell className="font-mono text-xs whitespace-nowrap">
                    {row.businessKey ?? "—"}
                  </BaeTableCell>
                  <BaeTableCell truncate className="max-w-[280px] font-medium">
                    {row.sourceName}
                  </BaeTableCell>
                  <BaeTableCell className="whitespace-nowrap">
                    <Badge variant="outline" className="text-xs">
                      {row.sourceTier ?? "—"}
                    </Badge>
                  </BaeTableCell>
                  <BaeTableCell className="whitespace-nowrap text-sm">
                    {row.approvalState ? formatEnumLabel(row.approvalState) : "—"}
                  </BaeTableCell>
                  <BaeTableCell className="overflow-hidden whitespace-nowrap">
                    <Badge
                      variant={freshnessVariant(row.freshness)}
                      className="max-w-full truncate text-xs"
                      title={formatFreshnessTitle(row.freshness)}
                    >
                      {formatFreshnessLabel(row.freshness)}
                    </Badge>
                  </BaeTableCell>
                  <BaeTableCell className="text-muted-foreground whitespace-nowrap text-sm">
                    {row.jurisdiction}
                  </BaeTableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {filtered.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              {showGesCitationsNotice
                ? "No unsupported citations in the registry table — see notice above."
                : "No sources match your filters."}
            </p>
          ) : null}

          <div className="flex items-center justify-between gap-4 pt-2">
            <p className="text-muted-foreground text-sm">
              Showing {filtered.length === 0 ? 0 : safePage * PAGE_SIZE + 1}–
              {Math.min((safePage + 1) * PAGE_SIZE, filtered.length)} of {filtered.length}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeft className="size-4" />
                Prev
              </Button>
              <span className="text-muted-foreground text-sm">
                {safePage + 1} / {pageCount}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={safePage >= pageCount - 1}
                onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
              >
                Next
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
          </>
          )}
        </CardContent>
      </Card>

      <SourceDetailSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        detail={detail}
        loading={detailLoading}
      />

      <RegistryAuditSheet
        open={auditOpen}
        onOpenChange={setAuditOpen}
        data={auditData}
        loading={auditLoading}
      />
    </div>
  );
}
