"use client";

import type { ComponentType, ReactNode } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "@/components/ui/tooltip";
import type { MeetingActionState } from "@/lib/pap/meeting-status";
import { cn } from "@/lib/utils";

type MeetingActionButtonProps = {
  label: string;
  icon: ComponentType<{ className?: string }>;
  action: MeetingActionState;
  href?: string;
  onClick?: () => void;
  loading?: boolean;
  variant?: "default" | "outline" | "secondary" | "ghost";
  size?: "default" | "sm" | "lg" | "icon";
  className?: string;
  trailing?: ReactNode;
};

export function MeetingActionButton({
  label,
  icon: Icon,
  action,
  href,
  onClick,
  loading = false,
  variant = "outline",
  size = "sm",
  className,
  trailing
}: MeetingActionButtonProps) {
  const disabled = !action.enabled || loading;
  const showTooltip = Boolean(action.reason);

  const content = (
    <>
      {loading ? <Loader2 className="size-4 animate-spin" /> : <Icon className="size-4" />}
      {label}
      {trailing}
    </>
  );

  const button =
    href && action.enabled && !loading ? (
      <Button asChild size={size} variant={variant} className={className}>
        <a href={href} target="_blank" rel="noreferrer">
          {content}
        </a>
      </Button>
    ) : (
      <Button
        type="button"
        size={size}
        variant={variant}
        className={className}
        disabled={disabled}
        onClick={action.enabled && !loading ? onClick : undefined}>
        {content}
      </Button>
    );

  if (!showTooltip) {
    return button;
  }

  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className={cn("inline-flex", disabled && "cursor-not-allowed")}>{button}</span>
        </TooltipTrigger>
        <TooltipContent sideOffset={6} className="max-w-xs text-center">
          {action.reason}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
