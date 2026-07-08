"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2Icon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { SourceDetail, SourceIntelligenceRow } from "@/lib/bae/types/dashboard.types";
import {
  JurisdictionScope,
  RegistryApprovalState,
  RiskLevel,
  SourceTier
} from "@/lib/bae/types/enums";

const SOURCE_CLASSES = [
  "Primary Authority",
  "Government Announcement",
  "Client Evidence",
  "Financial News",
  "Economic Report",
  "Internal Reference",
  "Other"
] as const;

const formSchema = z.object({
  sourceName: z.string().min(1, "Source name is required"),
  sourceTier: z.enum([
    SourceTier.T0,
    SourceTier.T1,
    SourceTier.T2,
    SourceTier.T3,
    SourceTier.T4,
    SourceTier.T5,
    SourceTier.T6,
    SourceTier.T7
  ]),
  primaryUrl: z.string().url("Enter a valid URL"),
  sourceClass: z.string().min(1, "Source class is required"),
  jurisdiction: z.string().min(1, "Jurisdiction is required"),
  domainUse: z.string().min(1),
  riskLevel: z.string().min(1),
  permittedUse: z.string().optional(),
  prohibitedUse: z.string().optional(),
  approvalState: z.string().optional()
});

export type SourceRegistryFormValues = z.infer<typeof formSchema>;

type SourceRegistryFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  source?: SourceIntelligenceRow | null;
  detail?: SourceDetail | null;
  saving: boolean;
  onSubmit: (values: SourceRegistryFormValues) => Promise<void>;
};

const defaultValues: SourceRegistryFormValues = {
  sourceName: "",
  sourceTier: SourceTier.T3,
  primaryUrl: "",
  sourceClass: "Primary Authority",
  jurisdiction: JurisdictionScope.FEDERAL,
  domainUse: "BAE",
  riskLevel: RiskLevel.MODERATE,
  permittedUse: "",
  prohibitedUse: "",
  approvalState: RegistryApprovalState.PROPOSED
};

export function SourceRegistryFormDialog({
  open,
  onOpenChange,
  mode,
  source,
  detail,
  saving,
  onSubmit
}: SourceRegistryFormDialogProps) {
  const form = useForm<SourceRegistryFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues
  });

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && source) {
      form.reset({
        sourceName: source.sourceName,
        sourceTier: (source.sourceTier as SourceRegistryFormValues["sourceTier"]) ?? SourceTier.T3,
        primaryUrl: detail?.primaryUrl ?? "",
        sourceClass: "Primary Authority",
        jurisdiction: source.jurisdiction,
        domainUse: "BAE",
        riskLevel: RiskLevel.MODERATE,
        permittedUse: detail?.permittedUse ?? source.claimSupport,
        prohibitedUse: detail?.prohibitedUse ?? "",
        approvalState: source.approvalState ?? RegistryApprovalState.PROPOSED
      });
      return;
    }
    form.reset(defaultValues);
  }, [open, mode, source, detail, form]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "Add tier source" : "Edit tier source"}</DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Propose a new approved source for the registry. It starts in PROPOSED state."
              : "Update registry metadata. Tier changes affect governance rules."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="sourceName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Source name</FormLabel>
                  <FormControl>
                    <Input placeholder="IRS Publication 17" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="sourceTier"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tier</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select tier" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.values(SourceTier).map((tier) => (
                          <SelectItem key={tier} value={tier}>
                            {tier}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="jurisdiction"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Jurisdiction</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select jurisdiction" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.values(JurisdictionScope).map((scope) => (
                          <SelectItem key={scope} value={scope}>
                            {scope.replace(/_/g, " ")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="primaryUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Primary URL</FormLabel>
                  <FormControl>
                    <Input placeholder="https://www.irs.gov/..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="sourceClass"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Source class</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select class" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {SOURCE_CLASSES.map((item) => (
                          <SelectItem key={item} value={item}>
                            {item}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="riskLevel"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Risk level</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select risk" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.values(RiskLevel).map((level) => (
                          <SelectItem key={level} value={level}>
                            {level}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {mode === "edit" ? (
              <FormField
                control={form.control}
                name="approvalState"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Approval state</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select state" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.values(RegistryApprovalState).map((state) => (
                          <SelectItem key={state} value={state}>
                            {state.replace(/_/g, " ")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}

            <FormField
              control={form.control}
              name="permittedUse"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Permitted use</FormLabel>
                  <FormControl>
                    <Textarea rows={3} placeholder="How this source may be used in content..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="prohibitedUse"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Prohibited use</FormLabel>
                  <FormControl>
                    <Textarea rows={3} placeholder="Claims or uses that are not allowed..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2Icon className="mr-2 size-4 animate-spin" /> : null}
                {mode === "create" ? "Add source" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
