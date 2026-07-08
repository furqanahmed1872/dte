import { Suspense } from "react";

import { DashboardTableSkeleton } from "@/components/ui/dashboard-loading";
import { BaePageShell } from "../components/ux/bae-page-shell";
import { ApprovalsView } from "../components/approvals-view";

export default function BaeApprovalsPage() {
  return (
    <BaePageShell navHref="/dashboard/bae/approvals">
      <Suspense fallback={<DashboardTableSkeleton rows={8} />}>
        <ApprovalsView />
      </Suspense>
    </BaePageShell>
  );
}
