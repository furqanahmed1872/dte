"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useIsTablet } from "@/hooks/use-mobile";
import Link from "next/link";

import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarGroup,
  SidebarGroupContent,
  useSidebar
} from "@/components/ui/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import Logo from "@/components/layout/logo";
import { BAE_NAV_ITEMS, isBaeNavItemActive } from "@/lib/bae/navigation";
import { BaeNavIcon, BaeNavItemLabel } from "./bae-nav-status-badge";

export function BaeSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const { setOpen, setOpenMobile, isMobile } = useSidebar();
  const isTablet = useIsTablet();

  useEffect(() => {
    if (isMobile) setOpenMobile(false);
  }, [pathname, isMobile, setOpenMobile]);

  useEffect(() => {
    setOpen(!isTablet);
  }, [isTablet, setOpen]);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton className="hover:text-primary h-10 group-data-[collapsible=icon]:px-0!">
              <Logo />
              <span className="text-foreground font-semibold">BAE</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <ScrollArea className="h-full">
          <SidebarGroup>
            <SidebarGroupContent className="flex flex-col gap-2">
              <SidebarMenu>
                {BAE_NAV_ITEMS.map((item) => {
                  const active = isBaeNavItemActive(pathname, item.href);
                  const isPending = pendingHref === item.href;
                  const tooltip = item.title;

                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        className="text-black hover:bg-primary/90 data-[active=true]:bg-primary/90 hover:text-white data-[active=true]:text-white"
                        isActive={active}
                        tooltip={tooltip}
                        asChild>
                        <Link
                          href={item.href}
                          className="flex w-full min-w-0 items-center gap-2"
                          onClick={() => {
                            if (item.href !== pathname) setPendingHref(item.href);
                          }}>
                          {isPending ? (
                            <Spinner className="size-4 shrink-0" />
                          ) : (
                            <BaeNavIcon icon={item.icon} active={active} />
                          )}
                          <BaeNavItemLabel title={item.title} active={active} />
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </ScrollArea>
      </SidebarContent>
    </Sidebar>
  );
}
