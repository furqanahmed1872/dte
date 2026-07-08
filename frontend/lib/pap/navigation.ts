import type { LucideIcon } from "lucide-react";
import { CalendarDaysIcon, FileTextIcon, UsersIcon } from "lucide-react";

export const PAP_APP_NAME = "PAP";

export type PapNavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
};

export const PAP_NAV_ITEMS: PapNavItem[] = [
  { title: "Leads", href: "/dashboard/pap", icon: UsersIcon },
  { title: "Meetings", href: "/dashboard/pap/meetings", icon: CalendarDaysIcon },
  { title: "Content & Assets", href: "/dashboard/pap/articles", icon: FileTextIcon }
];

export function isPapNavItemActive(pathname: string, href: string): boolean {
  if (href === "/dashboard/pap") {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function resolvePapPageTitle(pathname: string): string {
  const normalized = pathname.replace(/\/$/, "") || "/";

  const routes = [...PAP_NAV_ITEMS.map(({ href, title }) => ({ href, title }))].sort(
    (a, b) => b.href.length - a.href.length
  );

  for (const route of routes) {
    if (normalized === route.href || normalized.startsWith(`${route.href}/`)) {
      return route.title;
    }
  }

  return PAP_APP_NAME;
}

export function formatPapDocumentTitle(pageTitle: string): string {
  return pageTitle === PAP_APP_NAME ? PAP_APP_NAME : `${pageTitle} | ${PAP_APP_NAME}`;
}
