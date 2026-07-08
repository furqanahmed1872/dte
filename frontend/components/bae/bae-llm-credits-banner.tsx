"use client";

import { AlertTriangle, X } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  llmBannerDescription,
  llmBannerTitle,
} from "@/lib/bae/llm-status";
import type { BaeLlmStatus } from "@/lib/bae/types/llm-status.types";
import { cn } from "@/lib/utils";

type BaeLlmCreditsBannerProps = {
  status: BaeLlmStatus;
  onDismiss?: () => void;
  className?: string;
};

export function BaeLlmCreditsBanner({ status, onDismiss, className }: BaeLlmCreditsBannerProps) {
  const isDestructive = status.status === "exhausted" || status.status === "not_configured";
  const canDismiss = status.status === "low" && onDismiss;

  return (
    <Alert
      role="alert"
      variant={isDestructive ? "destructive" : "default"}
      className={cn(
        "rounded-none border-x-0 border-t-0",
        status.status === "low" && "border-amber-500/50 bg-amber-50 text-amber-950 dark:bg-amber-950/30 dark:text-amber-50",
        className,
      )}>
      <AlertTriangle className={status.status === "low" ? "text-amber-600" : undefined} />
      <div className="flex w-full items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <AlertTitle>{llmBannerTitle(status.status)}</AlertTitle>
          <AlertDescription className={status.status === "low" ? "text-amber-900/80 dark:text-amber-100/80" : undefined}>
            {llmBannerDescription(status.status, status.message, status.remainingCredits)}
          </AlertDescription>
        </div>
        {canDismiss ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0"
            aria-label="Dismiss low-credits warning"
            onClick={onDismiss}>
            <X className="size-4" />
          </Button>
        ) : null}
      </div>
    </Alert>
  );
}
