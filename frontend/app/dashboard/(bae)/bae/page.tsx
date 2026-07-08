import { Suspense } from "react";

import { DashboardCardGridSkeleton } from "@/components/ui/dashboard-loading";
import { BaePageShell } from "./components/ux/bae-page-shell";
import { CommandCenterView } from "./components/command-center-view";

export default function BaeCommandCenterPage() {
  return (
    <BaePageShell navHref="/dashboard/bae" showStepper={false}>
      <Suspense fallback={<DashboardCardGridSkeleton />}>
        <CommandCenterView />
      </Suspense>
    </BaePageShell>
  );
}
