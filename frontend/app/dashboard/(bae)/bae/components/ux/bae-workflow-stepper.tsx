"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { BAE_WORKFLOW_STEPS, resolveWorkflowStep } from "@/lib/bae/navigation";

export function BaeWorkflowStepper() {
  const pathname = usePathname();
  const activeStep = resolveWorkflowStep(pathname);

  if (activeStep === undefined && pathname === "/dashboard/bae") {
    return null;
  }

  return (
    <nav
      aria-label="Content workflow"
      className="text-muted-foreground mb-3 flex flex-wrap items-center gap-1 text-[11px]">
      {BAE_WORKFLOW_STEPS.map((step, index) => {
        const isActive = activeStep === index;
        const isPast = activeStep !== undefined && index < activeStep;

        return (
          <span key={step.href} className="flex items-center gap-1">
            {index > 0 ? <span className="text-border px-0.5">›</span> : null}
            <Link
              href={step.href}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 transition-colors",
                isActive && "bg-primary/10 text-primary font-medium",
                isPast && "text-emerald-700",
                !isActive && !isPast && "hover:text-foreground"
              )}>
              <span
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold",
                  isActive && "bg-primary text-primary-foreground",
                  isPast && "bg-emerald-100 text-emerald-800",
                  !isActive && !isPast && "bg-muted"
                )}>
                {isPast ? <CheckIcon className="size-2.5" /> : index + 1}
              </span>
              {step.label}
            </Link>
          </span>
        );
      })}
    </nav>
  );
}
