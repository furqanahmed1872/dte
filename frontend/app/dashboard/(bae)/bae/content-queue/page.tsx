import { Suspense } from "react";

import { DashboardTableSkeleton } from "@/components/ui/dashboard-loading";
import { BaePageShell } from "../components/ux/bae-page-shell";
import { ContentQueueView } from "../components/content-queue-view";

export default function BaeContentQueuePage() {
  return (
    <BaePageShell navHref="/dashboard/bae/content-queue">
      <Suspense fallback={<DashboardTableSkeleton rows={8} />}>
        <ContentQueueView />
      </Suspense>
    </BaePageShell>
  );
}
