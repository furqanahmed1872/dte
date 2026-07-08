import { Suspense } from "react";

import { DashboardTableSkeleton } from "@/components/ui/dashboard-loading";
import { LeadsList } from "./components/leads-list";

export default function PapLeadsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-primary text-5xl mb-1 font-semibold">Leads</h1>
        <p className="text-muted-foreground text-sm">Inbound submissions from PAP contact and article forms.</p>
      </div>

      <Suspense fallback={<DashboardTableSkeleton rows={8} />}>
        <LeadsList />
      </Suspense>
    </div>
  );
}
