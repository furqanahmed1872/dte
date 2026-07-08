import { Suspense } from "react";

import { DashboardTableSkeleton } from "@/components/ui/dashboard-loading";
import { BaePageShell } from "../components/ux/bae-page-shell";
import { TopicsHubView } from "../components/topics-hub-view";

export default function BaeTopicsPage() {
  return (
    <BaePageShell navHref="/dashboard/bae/topics">
      <Suspense fallback={<DashboardTableSkeleton rows={8} />}>
        <TopicsHubView />
      </Suspense>
    </BaePageShell>
  );
}
