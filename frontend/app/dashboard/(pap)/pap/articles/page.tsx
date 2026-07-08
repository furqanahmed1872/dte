import { Suspense } from "react";

import { DashboardListSkeleton } from "@/components/ui/dashboard-loading";
import { ArticlesList } from "../components/articles-list";

export default function PapArticlesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-primary mb-1 text-5xl font-semibold">Content &amp; Assets</h1>
        <p className="text-muted-foreground text-sm">
          Blog and webinar library — review inbound content from BAE and publish to the public
          site.
        </p>
      </div>
      <Suspense fallback={<DashboardListSkeleton rows={5} />}>
        <ArticlesList />
      </Suspense>
    </div>
  );
}
