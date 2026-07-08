import { Suspense } from "react";

import { DashboardTableSkeleton } from "@/components/ui/dashboard-loading";
import { MeetingsList } from "../components/meetings-list";

export default function PapMeetingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-primary mb-1 text-5xl font-semibold">Meetings</h1>
        <p className="text-muted-foreground text-sm">
          Scheduled consultations from Calendly — recordings and transcripts from Recall.ai.
        </p>
      </div>

      <Suspense fallback={<DashboardTableSkeleton rows={8} columns={6} />}>
        <MeetingsList />
      </Suspense>
    </div>
  );
}
