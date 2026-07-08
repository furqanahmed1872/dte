"use client";

import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { RuntimeAuditData } from "@/lib/bae/types/dashboard.types";

type RegistryAuditSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: RuntimeAuditData | null;
  loading: boolean;
};

export function RegistryAuditSheet({ open, onOpenChange, data, loading }: RegistryAuditSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="border-b pb-4">
          <SheetTitle className="text-left text-base">Runtime packet audit</SheetTitle>
          <SheetDescription className="text-left">
            Agent fetch activity and unresolved runtime errors. Count on the card = fetch logs + open errors.
          </SheetDescription>
        </SheetHeader>

        {loading ? (
          <div className="space-y-4 p-4">
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : data ? (
          <div className="space-y-6 p-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">Fetch logs: {data.breakdown.fetchLogs}</Badge>
              <Badge variant="outline">Unresolved errors: {data.breakdown.unresolvedErrors}</Badge>
            </div>

            <section className="space-y-3">
              <h3 className="text-sm font-medium">Recent fetch logs</h3>
              {data.fetchLogs.length === 0 ? (
                <p className="text-muted-foreground text-sm">No fetch logs recorded yet.</p>
              ) : (
                <ul className="space-y-3">
                  {data.fetchLogs.map((log) => (
                    <li key={log.id} className="border-muted rounded-md border p-3 text-sm">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {log.fetchStatus}
                        </Badge>
                        <span className="text-muted-foreground font-mono text-xs">{log.businessKey}</span>
                      </div>
                      <p className="text-muted-foreground line-clamp-2 text-xs">{log.fetchUrl}</p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {new Date(log.fetchedAt).toLocaleString()}
                        {log.httpStatus ? ` · HTTP ${log.httpStatus}` : ""}
                      </p>
                      {log.excerptText ? (
                        <p className="mt-2 line-clamp-3 text-xs leading-relaxed">{log.excerptText}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-3">
              <h3 className="text-sm font-medium">Unresolved errors</h3>
              {data.errors.length === 0 ? (
                <p className="text-muted-foreground text-sm">No unresolved runtime errors.</p>
              ) : (
                <ul className="space-y-3">
                  {data.errors.map((err) => (
                    <li key={err.id} className="border-muted rounded-md border p-3 text-sm">
                      <div className="mb-1 flex flex-wrap gap-2">
                        <Badge variant="outline" className="text-xs">
                          {err.eventType}
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          {err.recoveryStatus}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed">{err.message}</p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {new Date(err.createdAt).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        ) : (
          <p className="text-muted-foreground p-4 text-sm">Audit details could not be loaded.</p>
        )}
      </SheetContent>
    </Sheet>
  );
}
