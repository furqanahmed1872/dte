"use client";

import * as React from "react";

import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DashboardTableBodySkeletonRows } from "@/components/ui/dashboard-loading";
import type { Lead } from "@/lib/leads/lead.types";
import {
  formatLeadReceivedAt,
  formatLeadSource,
  truncateLeadMessage
} from "@/lib/leads/lead.utils";

function initialsOf(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

type LeadsTableProps = {
  leads: Lead[];
  isLoading?: boolean;
  onSelectLead?: (lead: Lead) => void;
};

export function LeadsTable({ leads, isLoading, onSelectLead }: LeadsTableProps) {
  const [search, setSearch] = React.useState("");

  const filtered = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return leads;
    return leads.filter((lead) =>
      [
        lead.fullName,
        lead.email,
        lead.phone,
        lead.companyName,
        lead.serviceInterest,
        lead.message,
        lead.source,
        formatLeadSource(lead.source)
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [leads, search]);

  return (
    <div className="space-y-4">
      <Input
        placeholder="Search name, email, company, message, source…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-md"
      />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Message</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Consent</TableHead>
              <TableHead>Received</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <DashboardTableBodySkeletonRows rows={5} columns={7} />
            ) : filtered.length ? (
              filtered.map((lead) => (
                <TableRow
                  key={lead.id}
                  className={onSelectLead ? "hover:bg-muted/50 cursor-pointer" : undefined}
                  onClick={() => onSelectLead?.(lead)}
                  onKeyDown={(event) => {
                    if (!onSelectLead) return;
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelectLead(lead);
                    }
                  }}
                  tabIndex={onSelectLead ? 0 : undefined}
                  role={onSelectLead ? "button" : undefined}
                  aria-label={onSelectLead ? `View lead from ${lead.fullName}` : undefined}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="size-9">
                        <AvatarFallback className="text-xs">{initialsOf(lead.fullName)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="max-w-[14rem] truncate font-medium">{lead.fullName}</div>
                        {lead.serviceInterest && (
                          <div className="text-muted-foreground max-w-[14rem] truncate text-xs">
                            {lead.serviceInterest}
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="max-w-[12rem] truncate text-sm">{lead.email}</div>
                    <div className="text-muted-foreground text-xs">{lead.phone}</div>
                  </TableCell>
                  <TableCell className="max-w-[10rem] truncate text-sm">
                    {lead.companyName ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground max-w-[16rem] truncate text-sm">
                    {truncateLeadMessage(lead.message)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" title={lead.source}>
                      {formatLeadSource(lead.source)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {lead.emailConsent && <Badge variant="outline">Email</Badge>}
                      {lead.smsConsent && <Badge variant="outline">SMS</Badge>}
                      {!lead.emailConsent && !lead.smsConsent && (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                    {formatLeadReceivedAt(lead.createdAt)}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  No leads found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="text-muted-foreground text-sm">
        {filtered.length} lead(s) total.
        {onSelectLead ? " Click a row to view full details." : null}
      </div>
    </div>
  );
}
