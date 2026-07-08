"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PencilIcon, PlusIcon, Search, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { ApiError } from "@/lib/api/client";
import { baeSourceRegistryService } from "@/lib/bae/services/bae-source-registry.service";
import type { SourceDetail, SourceIntelligenceRow } from "@/lib/bae/types/dashboard.types";
import { formatEnumLabel } from "@/lib/bae/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SourceTier } from "@/lib/bae/types/enums";
import { BaeTableCell } from "./bae-table";
import {
  SourceRegistryFormDialog,
  type SourceRegistryFormValues
} from "./source-registry-form-dialog";

const TIERS = ["ALL", ...Object.values(SourceTier)] as const;

export function TierSourceRegistrySettings() {
  const [rows, setRows] = useState<SourceIntelligenceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<string>("ALL");
  const [showRetired, setShowRetired] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingSource, setEditingSource] = useState<SourceIntelligenceRow | null>(null);
  const [editingDetail, setEditingDetail] = useState<SourceDetail | null>(null);
  const [saving, setSaving] = useState(false);

  const [retireTarget, setRetireTarget] = useState<SourceIntelligenceRow | null>(null);
  const [retiring, setRetiring] = useState(false);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const data = await baeSourceRegistryService.listSources();
      setRows(data);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Failed to load sources";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (!showRetired && row.approvalState === "RETIRED") return false;
      if (tierFilter !== "ALL" && row.sourceTier !== tierFilter) return false;
      if (!q) return true;
      const haystack = [row.sourceName, row.businessKey ?? "", row.jurisdiction, row.approvalState ?? ""]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [rows, search, tierFilter, showRetired]);

  const retiredCount = useMemo(
    () => rows.filter((row) => row.approvalState === "RETIRED").length,
    [rows]
  );

  const activeCount = rows.length - retiredCount;

  function openCreate() {
    setFormMode("create");
    setEditingSource(null);
    setEditingDetail(null);
    setFormOpen(true);
  }

  async function openEdit(source: SourceIntelligenceRow) {
    setFormMode("edit");
    setEditingSource(source);
    setEditingDetail(null);
    setFormOpen(true);
    try {
      const detail = await baeSourceRegistryService.getSourceDetail(source.id);
      setEditingDetail(detail);
    } catch {
      toast.error("Could not load full source details for editing");
    }
  }

  async function handleSubmit(values: SourceRegistryFormValues) {
    setSaving(true);
    try {
      if (formMode === "create") {
        await baeSourceRegistryService.intakeSource({
          sourceName: values.sourceName,
          sourceTier: values.sourceTier,
          primaryUrl: values.primaryUrl,
          sourceClass: values.sourceClass,
          jurisdiction: values.jurisdiction,
          domainUse: values.domainUse,
          riskLevel: values.riskLevel,
          permittedUse: values.permittedUse,
          prohibitedUse: values.prohibitedUse
        });
        toast.success("Source added to registry (PROPOSED)");
      } else if (editingSource) {
        await baeSourceRegistryService.updateSource(editingSource.id, {
          sourceName: values.sourceName,
          sourceTier: values.sourceTier,
          primaryUrl: values.primaryUrl,
          sourceClass: values.sourceClass,
          jurisdiction: values.jurisdiction,
          domainUse: values.domainUse,
          riskLevel: values.riskLevel,
          permittedUse: values.permittedUse,
          prohibitedUse: values.prohibitedUse,
          approvalState: values.approvalState
        });
        toast.success("Source updated");
      }
      setFormOpen(false);
      await loadRows();
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Save failed";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function confirmRetire() {
    if (!retireTarget) return;
    setRetiring(true);
    try {
      await baeSourceRegistryService.retireSource(retireTarget.id, "Retired from governance settings");
      toast.success(`${retireTarget.sourceName} retired`);
      setRetireTarget(null);
      await loadRows();
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Could not retire source";
      toast.error(message);
    } finally {
      setRetiring(false);
    }
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-base">Tier source registry</CardTitle>
            <CardDescription>
              Add, update, or retire approved sources (T0–T7). New entries start as PROPOSED.
            </CardDescription>
          </div>
          <Button onClick={openCreate} className="shrink-0">
            <PlusIcon className="mr-2 size-4" />
            Add source
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative max-w-sm flex-1">
              <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input
                placeholder="Search sources..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={tierFilter} onValueChange={setTierFilter}>
              <SelectTrigger className="w-full lg:w-36">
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
            <Button
              variant={showRetired ? "secondary" : "outline"}
              size="sm"
              onClick={() => setShowRetired((v) => !v)}
            >
              {showRetired ? "Hide retired" : "Show retired"}
              {retiredCount > 0 ? (
                <Badge variant="secondary" className="ml-2 px-1.5">
                  {retiredCount}
                </Badge>
              ) : null}
            </Button>
          </div>

          <p className="text-muted-foreground text-sm">
            {activeCount} active · {retiredCount} retired
          </p>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-28">ASR ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead className="w-16">Tier</TableHead>
                <TableHead className="w-28">Approval</TableHead>
                <TableHead className="w-28">Jurisdiction</TableHead>
                <TableHead className="w-28 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground py-10 text-center text-sm">
                    Loading registry...
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground py-10 text-center text-sm">
                    No sources match your filters.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((row) => (
                  <TableRow key={row.id} className={row.approvalState === "RETIRED" ? "opacity-60" : undefined}>
                    <BaeTableCell className="font-mono text-xs whitespace-nowrap">
                      {row.businessKey ?? "—"}
                    </BaeTableCell>
                    <BaeTableCell truncate className="max-w-[240px] font-medium">
                      {row.sourceName}
                    </BaeTableCell>
                    <BaeTableCell>
                      <Badge variant="outline" className="text-xs">
                        {row.sourceTier ?? "—"}
                      </Badge>
                    </BaeTableCell>
                    <BaeTableCell className="text-sm whitespace-nowrap">
                      {row.approvalState ? formatEnumLabel(row.approvalState) : "—"}
                    </BaeTableCell>
                    <BaeTableCell className="text-muted-foreground text-sm whitespace-nowrap">
                      {row.jurisdiction}
                    </BaeTableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5"
                          onClick={() => openEdit(row)}
                        >
                          <PencilIcon className="size-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive h-8 gap-1.5"
                          disabled={row.approvalState === "RETIRED"}
                          onClick={() => setRetireTarget(row)}
                        >
                          <Trash2Icon className="size-3.5" />
                          Retire
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <SourceRegistryFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        mode={formMode}
        source={editingSource}
        detail={editingDetail}
        saving={saving}
        onSubmit={handleSubmit}
      />

      <AlertDialog open={!!retireTarget} onOpenChange={(open) => !open && setRetireTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retire this source?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium">{retireTarget?.sourceName}</span> will be marked RETIRED and
              removed from active registry use. Fetch logs and audit history are preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={retiring}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={retiring}
              onClick={(e) => {
                e.preventDefault();
                void confirmRetire();
              }}
            >
              {retiring ? "Retiring..." : "Retire source"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
