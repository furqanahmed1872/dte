import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboardIcon,
  InboxIcon,
  ListTodoIcon,
  CheckCircleIcon
} from "lucide-react";

export const BAE_APP_NAME = "BAE";

export type BaeNavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  description: string;
  /** Workflow step index (0-based) for stepper highlight */
  workflowStep?: number;
};

/** Primary sidebar + page titles (single source of truth) */
export const BAE_NAV_ITEMS: BaeNavItem[] = [
  {
    title: "Command Center",
    href: "/dashboard/bae",
    icon: LayoutDashboardIcon,
    description: "At-a-glance metrics — lists and workflows live on Topics, Content, and Approvals",
    workflowStep: undefined
  },
  {
    title: "Topics",
    href: "/dashboard/bae/topics",
    icon: InboxIcon,
    description: "Ideas and sources for new articles and webinars",
    workflowStep: 0
  },
  {
    title: "Content",
    href: "/dashboard/bae/content-queue",
    icon: ListTodoIcon,
    description: "Articles and webinars in progress",
    workflowStep: 1
  },
  {
    title: "Approvals",
    href: "/dashboard/bae/approvals",
    icon: CheckCircleIcon,
    description: "Read articles and say yes or no before they go on the website",
    workflowStep: 2
  }
];

export type BaeTopicsTab = {
  id: string;
  label: string;
};

export const BAE_TOPICS_TABS: BaeTopicsTab[] = [
  { id: "topics", label: "Ideas" },
  { id: "sources", label: "Sources" },
  { id: "registry", label: "Source settings" }
];

export type BaeWorkflowStep = {
  label: string;
  href: string;
};

/** Workflow breadcrumb — labels match main nav where possible */
export const BAE_WORKFLOW_STEPS: BaeWorkflowStep[] = [
  { label: "Topics", href: "/dashboard/bae/topics" },
  { label: "Content", href: "/dashboard/bae/content-queue" },
  { label: "Approvals", href: "/dashboard/bae/approvals" }
];

/** Legacy routes → redirect targets (for thin redirect pages) */
export const BAE_LEGACY_REDIRECTS: Record<string, string> = {
  "/dashboard/bae/sources": "/dashboard/bae/topics?tab=sources",
  "/dashboard/bae/calendar": "/dashboard/bae/approvals?filter=scheduled",
  "/dashboard/bae/platform-packs": "/dashboard/bae/approvals?filter=scheduled",
  "/dashboard/bae/publishing": "/dashboard/bae/approvals?filter=scheduled",
  "/dashboard/bae/analytics": "/dashboard/bae?section=analytics",
  "/dashboard/bae/settings": "/dashboard/bae/topics?tab=registry",
  "/dashboard/bae/routing": "/dashboard/bae/approvals"
};

export function getBaeNavItem(href: string): BaeNavItem | undefined {
  return BAE_NAV_ITEMS.find((item) => item.href === href);
}

export function isBaeNavItemActive(pathname: string, href: string): boolean {
  if (href === "/dashboard/bae") {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function resolveBaePageTitle(pathname: string): string {
  const normalized = pathname.replace(/\/$/, "") || "/";

  const routes = [...BAE_NAV_ITEMS.map(({ href, title }) => ({ href, title }))].sort(
    (a, b) => b.href.length - a.href.length
  );

  for (const route of routes) {
    if (normalized === route.href || normalized.startsWith(`${route.href}/`)) {
      return route.title;
    }
  }

  return BAE_APP_NAME;
}

export function formatBaeDocumentTitle(pageTitle: string): string {
  return pageTitle === BAE_APP_NAME ? BAE_APP_NAME : `${pageTitle} | ${BAE_APP_NAME}`;
}

export function resolveWorkflowStep(pathname: string): number | undefined {
  const item = BAE_NAV_ITEMS.find(
    (nav) => nav.href !== "/dashboard/bae" && isBaeNavItemActive(pathname, nav.href)
  );
  return item?.workflowStep;
}
