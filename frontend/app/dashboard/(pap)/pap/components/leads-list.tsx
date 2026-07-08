"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { ApiError } from "@/lib/api/client";
import { CrmDetailSheet } from "@/app/dashboard/(bae)/bae/components/crm-detail-sheet";
import { leadService } from "@/lib/leads/lead.service";
import type { Lead } from "@/lib/leads/lead.types";
import { mapInboundLeadToCrmRow } from "@/lib/leads/lead.utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LeadsTable } from "./leads-table";

export function LeadsList() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const leadIdFromUrl = searchParams.get("leadId");

  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);

    leadService
      .list()
      .then((res) => {
        if (!active) return;
        setLeads(res.data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load leads.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!leadIdFromUrl || isLoading) return;

    const lead = leads.find((row) => row.id === leadIdFromUrl);
    if (lead) {
      setSelectedLead(lead);
      setDetailOpen(true);
      return;
    }

    if (leads.length > 0) {
      setDetailOpen(false);
      setSelectedLead(null);
    }
  }, [leadIdFromUrl, isLoading, leads]);

  const selectedCrmRow = useMemo(
    () => (selectedLead ? mapInboundLeadToCrmRow(selectedLead) : null),
    [selectedLead]
  );

  function handleSelectLead(lead: Lead) {
    setSelectedLead(lead);
    setDetailOpen(true);
    router.replace(`/dashboard/pap?leadId=${encodeURIComponent(lead.id)}`, { scroll: false });
  }

  function handleDetailOpenChange(open: boolean) {
    setDetailOpen(open);
    if (!open) {
      setSelectedLead(null);
      if (leadIdFromUrl) {
        router.replace("/dashboard/pap", { scroll: false });
      }
    }
  }

  if (error) {
    return <p className="text-destructive text-sm">{error}</p>;
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>All Leads</CardTitle>
          <CardDescription>
            Inbound form submissions from the public site. Open a row for the full message and contact
            details.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LeadsTable leads={leads} isLoading={isLoading} onSelectLead={handleSelectLead} />
        </CardContent>
      </Card>

      <CrmDetailSheet
        mode="inbound"
        open={detailOpen}
        onOpenChange={handleDetailOpenChange}
        row={selectedCrmRow}
        inboundMeta={
          selectedLead
            ? {
                sourceKey: selectedLead.source,
                emailConsent: selectedLead.emailConsent,
                smsConsent: selectedLead.smsConsent
              }
            : undefined
        }
      />
    </>
  );
}
