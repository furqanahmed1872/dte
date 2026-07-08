import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

type DashboardTableSkeletonProps = {
  rows?: number;
  columns?: number;
  showFilterBar?: boolean;
  className?: string;
};

export function DashboardFilterBarSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-3", className)}>
      <Skeleton className="h-9 w-full max-w-sm" />
      <Skeleton className="h-9 w-28" />
      <Skeleton className="h-9 w-28" />
    </div>
  );
}

export function DashboardTableSkeleton({
  rows = 6,
  columns = 7,
  showFilterBar = true,
  className,
}: DashboardTableSkeletonProps) {
  return (
    <div
      className={cn("space-y-4", className)}
      role="status"
      aria-busy="true"
      aria-label="Loading table">
      {showFilterBar ? <DashboardFilterBarSkeleton /> : null}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto rounded-md border">
            <Table className="table-fixed w-full min-w-[56rem]">
              <TableHeader>
                <TableRow>
                  {Array.from({ length: columns }).map((_, index) => (
                    <TableHead key={index}>
                      <Skeleton className="h-4 w-20" />
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {Array.from({ length: rows }).map((_, rowIndex) => (
                  <TableRow key={rowIndex}>
                    {Array.from({ length: columns }).map((_, colIndex) => (
                      <TableCell key={colIndex}>
                        <Skeleton
                          className={cn("h-4", colIndex === 0 ? "w-32" : "w-full max-w-[8rem]")}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

type DashboardCardGridSkeletonProps = {
  cards?: number;
  className?: string;
};

export function DashboardCardGridSkeleton({ cards = 5, className }: DashboardCardGridSkeletonProps) {
  return (
    <div
      className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5", className)}
      role="status"
      aria-busy="true"
      aria-label="Loading cards">
      {Array.from({ length: cards }).map((_, index) => (
        <Card key={index}>
          <CardContent className="space-y-3 p-6">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-3 w-32" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

type DashboardPageLoaderProps = {
  label?: string;
  className?: string;
};

export function DashboardPageLoader({ label = "Loading…", className }: DashboardPageLoaderProps) {
  return (
    <div
      className={cn("text-muted-foreground flex min-h-48 flex-col items-center justify-center gap-3", className)}
      role="status"
      aria-busy="true"
      aria-label={label}>
      <Spinner className="size-6" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function DashboardListSkeleton({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)} role="status" aria-busy="true" aria-label="Loading list">
      {Array.from({ length: rows }).map((_, index) => (
        <Card key={index}>
          <CardContent className="space-y-2 p-4">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

type DashboardTableBodySkeletonRowsProps = {
  rows?: number;
  columns?: number;
};

export function DashboardTableBodySkeletonRows({
  rows = 5,
  columns = 7,
}: DashboardTableBodySkeletonRowsProps) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <TableRow key={rowIndex}>
          {Array.from({ length: columns }).map((_, colIndex) => (
            <TableCell key={colIndex}>
              <Skeleton
                className={cn("h-4", colIndex === 0 ? "w-32" : "w-full max-w-[8rem]")}
              />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  );
}
