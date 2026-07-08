import type { LucideIcon } from "lucide-react";

type BaeNavItemLabelProps = {
  title: string;
  active?: boolean;
};

export function BaeNavItemLabel({ title }: BaeNavItemLabelProps) {
  return (
    <span className="flex min-w-0 flex-1 flex-col items-start group-data-[collapsible=icon]:hidden">
      <span className="w-full truncate text-left leading-tight">{title}</span>
    </span>
  );
}

type BaeNavIconProps = {
  icon: LucideIcon;
  active?: boolean;
};

export function BaeNavIcon({ icon: Icon }: BaeNavIconProps) {
  return (
    <span className="relative shrink-0">
      <Icon className="size-4" />
    </span>
  );
}
