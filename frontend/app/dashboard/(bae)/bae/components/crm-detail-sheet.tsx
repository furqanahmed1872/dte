"use client";

import { useEffect, useState } from "react";
import { MailIcon, PhoneIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@/components/ui/sheet";
import { formatBaeDateTime, formatPlatformName } from "@/lib/bae/format";
import { formatLeadStatusLabel } from "@/lib/bae/crm-status";
import { LeadStatus } from "@/lib/bae/types/enums";
import type { CrmAttributionRow } from "@/lib/bae/types/dashboard.types";
import { CrmStatusBadge } from "./crm-status-badge";

const CONSULTATION_OUTCOMES = [
  "Engagement accepted",
  "Proposal sent",
  "Follow-up scheduled",
  "Not a fit",
  "No show",
  "Rescheduled"
];

export type InboundLeadSheetMeta = {
  sourceKey: string;
  emailConsent: boolean;
  smsConsent: boolean;
};

type CrmDetailSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  row: CrmAttributionRow | null;
  onUpdate?: (patch: Partial<CrmAttributionRow>) => void;
  mode?: "attribution" | "inbound";
  inboundMeta?: InboundLeadSheetMeta;
};

export function CrmDetailSheet({
  open,
  onOpenChange,
  row,
  onUpdate = () => undefined,
  mode = "attribution",
  inboundMeta
}: CrmDetailSheetProps) {
  const [notes, setNotes] = useState("");
  const [followUpOwner, setFollowUpOwner] = useState("");
  const [consultationOutcome, setConsultationOutcome] = useState("");
  const isInbound = mode === "inbound";

  useEffect(() => {
    if (row) {
      setNotes(row.notes ?? "");
      setFollowUpOwner(row.followUpOwner ?? "");
      setConsultationOutcome(row.consultationOutcome ?? "");
    }
  }, [row]);

  const conversionAction =
    row?.leadStatus === LeadStatus.CONVERTED_CLIENT
      ? "Converted to client"
      : row?.leadStatus === LeadStatus.CONSULTATION_BOOKED
        ? "Consultation booked"
        : row?.leadStatus === LeadStatus.CONSULTATION_COMPLETED
          ? "Consultation completed"
          : row?.leadStatus === LeadStatus.QUALIFIED
            ? "Lead qualified"
            : "Lead captured";

  const phoneHref = row?.leadPhone ? `tel:${row.leadPhone.replace(/\s/g, "")}` : undefined;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col overflow-hidden sm:max-w-lg">
        {row ? (
          <>
            <SheetHeader className="shrink-0 border-b pb-4">
              <div className="flex flex-wrap gap-2 pr-8">
                <CrmStatusBadge status={row.leadStatus} />
                {isInbound && inboundMeta?.emailConsent ? (
                  <Badge variant="outline">Email consent</Badge>
                ) : null}
                {isInbound && inboundMeta?.smsConsent ? (
                  <Badge variant="outline">SMS consent</Badge>
                ) : null}
                {isInbound && !inboundMeta?.emailConsent && !inboundMeta?.smsConsent ? (
                  <Badge variant="outline">No marketing consent</Badge>
                ) : null}
              </div>
              <SheetTitle className="text-foreground text-left text-base leading-snug">
                {row.leadName}
              </SheetTitle>
              <SheetDescription className="text-left">
                {isInbound && row.capturedAt
                  ? `Submitted ${formatBaeDateTime(row.capturedAt)} via ${row.leadSource}`
                  : row.leadEmail}
              </SheetDescription>
            </SheetHeader>

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-4 pb-6">
              {isInbound ? (
                <>
                  <section className="space-y-3">
                    <h3 className="text-sm font-medium">Submission</h3>
                    <dl className="space-y-3 text-sm">
                      <div>
                        <dt className="text-muted-foreground">Source</dt>
                        <dd className="mt-0.5">{row.leadSource}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Source key</dt>
                        <dd className="mt-0.5 font-mono text-xs">{inboundMeta?.sourceKey ?? row.originatingContent}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Lead ID</dt>
                        <dd className="mt-0.5 break-all font-mono text-xs">{row.id}</dd>
                      </div>
                    </dl>
                  </section>

                  <Separator />

                  <section className="space-y-3">
                    <h3 className="text-sm font-medium">Lead identity</h3>
                    <dl className="space-y-3 text-sm">
                      <div>
                        <dt className="text-muted-foreground">Name</dt>
                        <dd className="mt-0.5">{row.leadName}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Email</dt>
                        <dd className="mt-0.5 break-all">
                          <a href={`mailto:${row.leadEmail}`} className="hover:underline">
                            {row.leadEmail}
                          </a>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Phone</dt>
                        <dd className="mt-0.5">
                          {phoneHref ? (
                            <a href={phoneHref} className="hover:underline">
                              {row.leadPhone}
                            </a>
                          ) : (
                            "—"
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Business</dt>
                        <dd className="mt-0.5">{row.businessName ?? "—"}</dd>
                      </div>
                    </dl>
                  </section>

                  <Separator />

                  <section className="space-y-3">
                    <h3 className="text-sm font-medium">Service interest</h3>
                    <p className="text-sm">{row.serviceInterest}</p>
                  </section>

                  <Separator />

                  <section className="space-y-3">
                    <h3 className="text-sm font-medium">Message</h3>
                    {row.notes ? (
                      <div className="bg-muted/40 rounded-lg border p-3 text-sm leading-relaxed whitespace-pre-wrap">
                        {row.notes}
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-sm">—</p>
                    )}
                  </section>
                </>
              ) : (
                <>
                  <section className="space-y-3">
                    <h3 className="text-sm font-medium">Attribution</h3>
                    <dl className="space-y-3 text-sm">
                      <div>
                        <dt className="text-muted-foreground">Campaign</dt>
                        <dd className="mt-0.5">{row.campaignLabel ?? "—"}</dd>
                      </div>
                    </dl>
                    <ol className="space-y-3 text-sm">
                      <li>
                        <p className="font-medium">① First touch</p>
                        <p className="text-muted-foreground mt-0.5 text-xs leading-relaxed">
                          {row.firstTouchPlatform ?? formatPlatformName(row.originatingPlatform)} ·{" "}
                          {row.firstTouchContent ?? row.originatingContent}
                          {row.firstTouchDate ? ` · ${formatBaeDateTime(row.firstTouchDate)}` : ""}
                        </p>
                      </li>
                      <li>
                        <p className="font-medium">② CTA clicked</p>
                        <p className="mt-0.5 text-sm">{row.ctaLabel ?? row.originatingCta ?? "—"}</p>
                        {(row.ctaId ?? row.originatingCta) ? (
                          <p className="text-muted-foreground mt-0.5 font-mono text-[11px]">
                            {row.ctaId ?? row.originatingCta}
                          </p>
                        ) : null}
                      </li>
                      <li>
                        <p className="font-medium">③ Destination page</p>
                        <p className="text-muted-foreground mt-0.5 break-all font-mono text-xs">
                          {row.destinationUrl ?? "—"}
                        </p>
                        {row.lastTouch ? (
                          <p className="text-muted-foreground mt-0.5 text-xs">
                            Last touch: {row.lastTouch}
                          </p>
                        ) : null}
                      </li>
                      <li>
                        <p className="font-medium">④ Conversion action</p>
                        <p className="text-muted-foreground mt-0.5 text-xs">{conversionAction}</p>
                      </li>
                    </ol>
                  </section>

                  <Separator />

                  <section className="space-y-3">
                    <h3 className="text-sm font-medium">Lead identity</h3>
                    <dl className="space-y-3 text-sm">
                      <div>
                        <dt className="text-muted-foreground">Name</dt>
                        <dd className="mt-0.5">{row.leadName}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Email</dt>
                        <dd className="mt-0.5 break-all">{row.leadEmail}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Phone</dt>
                        <dd className="mt-0.5">{row.leadPhone ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Business</dt>
                        <dd className="mt-0.5">{row.businessName ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Role</dt>
                        <dd className="mt-0.5">{row.role ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Location</dt>
                        <dd className="mt-0.5">{row.location ?? "—"}</dd>
                      </div>
                    </dl>
                  </section>

                  <Separator />

                  <section className="space-y-3">
                    <h3 className="text-sm font-medium">Service interest</h3>
                    <dl className="space-y-3 text-sm">
                      <div>
                        <dt className="text-muted-foreground">Service</dt>
                        <dd className="mt-0.5">{row.serviceInterest}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Urgency</dt>
                        <dd className="mt-0.5">{row.urgency ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Qualified</dt>
                        <dd className="mt-0.5">
                          {row.qualified === null ? "—" : row.qualified ? "Yes" : "No"}
                        </dd>
                      </div>
                    </dl>
                    <div className="space-y-1.5">
                      <Label htmlFor="follow-up-owner" className="text-sm font-normal">
                        Follow-up owner
                      </Label>
                      <Input
                        id="follow-up-owner"
                        className="h-9"
                        value={followUpOwner}
                        onChange={(e) => setFollowUpOwner(e.target.value)}
                        onBlur={() => onUpdate({ followUpOwner })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="lead-notes" className="text-sm font-normal">
                        Notes
                      </Label>
                      <Textarea
                        id="lead-notes"
                        className="min-h-[88px]"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        onBlur={() => onUpdate({ notes })}
                      />
                    </div>
                  </section>

                  <Separator />

                  <section className="space-y-3">
                    <h3 className="text-sm font-medium">Consultation</h3>
                    <dl className="space-y-3 text-sm">
                      <div>
                        <dt className="text-muted-foreground">Date</dt>
                        <dd className="mt-0.5">
                          {row.consultationDate ? formatBaeDateTime(row.consultationDate) : "—"}
                        </dd>
                      </div>
                    </dl>
                    {(row.leadStatus === LeadStatus.CONSULTATION_COMPLETED ||
                      row.leadStatus === LeadStatus.CONVERTED_CLIENT) && (
                      <div className="space-y-1.5">
                        <Label className="text-sm font-normal">Outcome</Label>
                        <Select
                          value={consultationOutcome || undefined}
                          onValueChange={(value) => {
                            setConsultationOutcome(value);
                            onUpdate({ consultationOutcome: value });
                          }}>
                          <SelectTrigger className="h-9">
                            <SelectValue placeholder="Select outcome" />
                          </SelectTrigger>
                          <SelectContent>
                            {CONSULTATION_OUTCOMES.map((outcome) => (
                              <SelectItem key={outcome} value={outcome}>
                                {outcome}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </section>

                  {row.leadStatus === LeadStatus.CONVERTED_CLIENT && (
                    <>
                      <Separator />
                      <section className="space-y-3">
                        <h3 className="text-sm font-medium">Financial outcome</h3>
                        <dl className="space-y-3 text-sm">
                          <div>
                            <dt className="text-muted-foreground">Estimated value</dt>
                            <dd className="mt-0.5">
                              {row.estimatedValue != null
                                ? `$${row.estimatedValue.toLocaleString()}`
                                : "—"}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Revenue confirmed</dt>
                            <dd className="mt-0.5">
                              {row.revenueConfirmed != null
                                ? `$${row.revenueConfirmed.toLocaleString()}`
                                : "—"}
                            </dd>
                          </div>
                        </dl>
                      </section>
                    </>
                  )}

                  {row.statusUpdatedAt ? (
                    <p className="text-muted-foreground text-xs">
                      Status updated {formatBaeDateTime(row.statusUpdatedAt)}
                    </p>
                  ) : null}

                  {row.capturedAt ? (
                    <p className="text-muted-foreground text-xs">
                      Captured {formatBaeDateTime(row.capturedAt)} ·{" "}
                      {formatLeadStatusLabel(row.leadStatus)}
                    </p>
                  ) : null}
                </>
              )}
            </div>

            {isInbound ? (
              <SheetFooter className="shrink-0 flex-row gap-2 border-t px-4 py-4">
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  Close
                </Button>
                <Button asChild variant="default" size="sm">
                  <a href={`mailto:${row.leadEmail}`}>
                    <MailIcon className="size-4" />
                    Email lead
                  </a>
                </Button>
                {phoneHref ? (
                  <Button asChild variant="outline" size="sm">
                    <a href={phoneHref}>
                      <PhoneIcon className="size-4" />
                      Call
                    </a>
                  </Button>
                ) : null}
              </SheetFooter>
            ) : null}
          </>
        ) : (
          <p className="text-muted-foreground p-6 text-sm">Lead not found.</p>
        )}
      </SheetContent>
    </Sheet>
  );
}
