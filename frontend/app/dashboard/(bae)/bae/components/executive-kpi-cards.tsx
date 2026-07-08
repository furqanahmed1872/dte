"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { Card, CardContent } from "@/components/ui/card";
import type { ExecutiveSummary } from "@/lib/bae/types/dashboard.types";
import { baeDashboardService } from "@/lib/bae/services/bae-dashboard.service";
import { formatLeadRecencyLabel } from "@/lib/leads/lead.utils";
import { DashboardCardGridSkeleton } from "@/components/ui/dashboard-loading";

type KpiCard = {
  label: string;
  value: string;
  sublabel?: string;
  href?: string;
};

function buildKpiCards(summary: ExecutiveSummary): KpiCard[] {
  return [
    {
      label: "Pending approvals (today)",
      value: String(summary.pendingApprovalsToday),
      sublabel: "Awaiting CPA review",
      href: "/dashboard/bae/approvals"
    },
    {
      label: "Scheduled for publish",
      value: String(summary.scheduledCount),
      sublabel: "Ready for website",
      href: "/dashboard/bae/approvals?filter=scheduled"
    },
    {
      label: "Blockers / errors",
      value: String(summary.blockersCount),
      sublabel: "Control states",
      href: "/dashboard/bae/content-queue"
    },
    {
      label: "Total impressions",
      value: summary.performanceSummary.totalImpressions.toLocaleString(),
      sublabel: summary.performanceSummary.snapshotPeriod,
      href: "/dashboard/bae?section=analytics"
    },
    {
      label: "Content clicks",
      value: summary.performanceSummary.totalClicks.toLocaleString(),
      sublabel: "Engagement",
      href: "/dashboard/bae?section=analytics"
    },
    {
      label: "New leads",
      value: String(summary.newLeadsCount),
      sublabel: formatLeadRecencyLabel(summary.newLeadsPeriodDays),
      href: "/dashboard/pap"
    }
  ];
}

function KpiCardView({ card }: { card: KpiCard }) {
  const content = (
    <CardContent className="p-0">
      <p className="text-muted-foreground text-xs font-medium">{card.label}</p>
      <p className="text-primary mt-1 text-2xl font-semibold">{card.value}</p>
      {card.sublabel ? <p className="text-muted-foreground mt-1 text-xs">{card.sublabel}</p> : null}
    </CardContent>
  );

  if (!card.href) {
    return (
      <Card className="p-4">
        {content}
      </Card>
    );
  }

  return (
    <Link href={card.href} className="block h-full">
      <Card className="hover:bg-muted/40 h-full p-4 transition-colors">
        {content}
      </Card>
    </Link>
  );
}

export function ExecutiveKpiCards() {
  const [cards, setCards] = useState<KpiCard[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    baeDashboardService
      .getExecutiveSummary()
      .then((summary) => setCards(buildKpiCards(summary)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <DashboardCardGridSkeleton cards={6} className="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6" />;
  }

  if (!cards.length) {
    return <p className="text-muted-foreground text-sm">No executive metrics yet.</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => (
        <KpiCardView key={card.label} card={card} />
      ))}
    </div>
  );
}
