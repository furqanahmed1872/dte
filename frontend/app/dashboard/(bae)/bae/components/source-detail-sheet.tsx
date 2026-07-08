"use client";

import { ExternalLink } from "lucide-react";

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
import { Skeleton } from "@/components/ui/skeleton";
import type { SourceDetail } from "@/lib/bae/types/dashboard.types";
import { formatEnumLabel } from "@/lib/bae/format";
import { BAE_DETAIL_SHEET_CLASS } from "./ux/bae-detail-panel.constants";

type SourceDetailSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  detail: SourceDetail | null;
  loading: boolean;
};

function freshnessVariant(freshness: string): "default" | "secondary" | "destructive" | "outline" {
  if (freshness === "STALE" || freshness === "REVIEW_REQUIRED") return "destructive";
  if (freshness === "AGING") return "secondary";
  return "outline";
}

export function SourceDetailSheet({ open, onOpenChange, detail, loading }: SourceDetailSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className={`${BAE_DETAIL_SHEET_CLASS} overflow-y-auto`}>
        {loading ? (
          <div className="space-y-4 p-4 pt-10">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : detail ? (
          <>
            <SheetHeader className="border-b pb-4">
              <div className="flex flex-wrap items-center gap-2 pr-8">
                {detail.businessKey ? (
                  <Badge variant="secondary" className="font-mono text-xs">
                    {detail.businessKey}
                  </Badge>
                ) : null}
                {detail.sourceTier ? <Badge variant="outline">{detail.sourceTier}</Badge> : null}
                {detail.approvalState ? (
                  <Badge variant="outline">{formatEnumLabel(detail.approvalState)}</Badge>
                ) : null}
              </div>
              <SheetTitle className="text-left text-base leading-snug">{detail.sourceName}</SheetTitle>
              <SheetDescription className="text-left">
                {formatEnumLabel(detail.sourceType)} · {detail.jurisdiction}
              </SheetDescription>
            </SheetHeader>

            <div className="space-y-6 px-4 pb-6">
              <section className="space-y-2">
                <h3 className="text-sm font-medium">Registry status</h3>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline">{detail.reliability}</Badge>
                  <Badge variant={freshnessVariant(detail.freshness)}>{detail.freshness}</Badge>
                </div>
                {detail.riskNote ? (
                  <p className="text-sm text-amber-600 dark:text-amber-400">{detail.riskNote}</p>
                ) : null}
              </section>

              {detail.primaryUrl ? (
                <section className="space-y-2">
                  <h3 className="text-sm font-medium">Primary URL</h3>
                  <Button variant="outline" size="sm" className="h-auto max-w-full justify-start py-2" asChild>
                    <a href={detail.primaryUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="mr-2 size-3.5 shrink-0" />
                      <span className="truncate">{detail.primaryUrl}</span>
                    </a>
                  </Button>
                </section>
              ) : null}

              <Separator />

              <section className="space-y-2">
                <h3 className="text-sm font-medium">Permitted use</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {detail.permittedUse ?? detail.claimSupport}
                </p>
              </section>

              {detail.prohibitedUse ? (
                <section className="space-y-2">
                  <h3 className="text-sm font-medium">Prohibited use</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{detail.prohibitedUse}</p>
                </section>
              ) : null}

              {detail.recentFetchLogs.length > 0 ? (
                <>
                  <Separator />
                  <section className="space-y-3">
                    <h3 className="text-sm font-medium">Recent fetch logs</h3>
                    <ul className="space-y-3">
                      {detail.recentFetchLogs.map((log) => (
                        <li
                          key={log.id}
                          className="border-muted rounded-md border p-3 text-sm"
                        >
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className="text-xs">
                              {log.fetchStatus}
                            </Badge>
                            <span className="text-muted-foreground text-xs">
                              {new Date(log.fetchedAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-muted-foreground line-clamp-2 text-xs">{log.fetchUrl}</p>
                          {log.excerptText ? (
                            <p className="mt-2 line-clamp-3 text-xs leading-relaxed">{log.excerptText}</p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </section>
                </>
              ) : null}

              {detail.lastCheckedAt ? (
                <p className="text-muted-foreground text-xs">
                  Last checked: {new Date(detail.lastCheckedAt).toLocaleString()}
                </p>
              ) : null}
            </div>
          </>
        ) : (
          <p className="text-muted-foreground p-4 text-sm">Source details could not be loaded.</p>
        )}
      </SheetContent>
    </Sheet>
  );
}
