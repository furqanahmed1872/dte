"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";

import { DashboardCardGridSkeleton } from "@/components/ui/dashboard-loading";
import { ExecutiveKpiCards } from "./executive-kpi-cards";
import { StatusBreakdownChart } from "./status-breakdown-chart";
import { DashboardAnalyticsSection } from "./dashboard-analytics-section";

function ScrollToSection() {
  const searchParams = useSearchParams();
  const section = searchParams.get("section");

  useEffect(() => {
    if (!section) return;
    const target = document.getElementById(section);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [section]);

  return null;
}

function CommandCenterContent() {
  return (
    <div className="space-y-8">
      <ExecutiveKpiCards />
      <StatusBreakdownChart />
      <Suspense fallback={null}>
        <ScrollToSection />
      </Suspense>
      <DashboardAnalyticsSection />
    </div>
  );
}

export function CommandCenterView() {
  return (
    <Suspense fallback={<DashboardCardGridSkeleton cards={5} />}>
      <CommandCenterContent />
    </Suspense>
  );
}
