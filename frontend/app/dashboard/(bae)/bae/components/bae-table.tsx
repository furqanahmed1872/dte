import type { ReactNode } from "react";

import { TableCell } from "@/components/ui/table";
import { cn } from "@/lib/utils";

/** Use on `<Table>` for stable column widths and truncation */
export const BAE_TABLE_CLASS = "table-fixed w-full min-w-[56rem]";

type BaeTableCellProps = {
  children: ReactNode;
  className?: string;
  title?: string;
  truncate?: boolean;
  colSpan?: number;
};

export function BaeTableCell({
  children,
  className,
  title,
  truncate = false,
  colSpan,
}: BaeTableCellProps) {
  const textTitle =
    title ?? (typeof children === "string" ? children : undefined);

  return (
    <TableCell
      colSpan={colSpan}
      className={cn(truncate && "max-w-0 truncate", className)}
      title={textTitle}>
      {children}
    </TableCell>
  );
}
