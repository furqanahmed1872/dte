import React from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { PapSidebar } from "@/components/layout/sidebar/pap-sidebar";
import { PapHeader } from "@/components/layout/header/pap-header";
import { AuthProvider } from "@/providers/AuthProvider";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { PapDocumentTitle } from "@/components/pap/pap-document-title";
import { PAP_APP_NAME } from "@/lib/pap/navigation";

export const metadata: Metadata = {
  title: {
    default: PAP_APP_NAME,
    template: `%s | ${PAP_APP_NAME}`
  }
};

export default async function PapLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const defaultOpen =
    cookieStore.get("sidebar_state")?.value === "true" ||
    cookieStore.get("sidebar_state") === undefined;

  return (
    <AuthProvider>
      <AuthGuard>
        <PapDocumentTitle />
        <SidebarProvider
          defaultOpen={defaultOpen}
          style={
            {
              "--sidebar-width": "calc(var(--spacing) * 64)",
              "--header-height": "calc(var(--spacing) * 14)",
              "--content-padding": "calc(var(--spacing) * 4)",
              "--content-margin": "calc(var(--spacing) * 1.5)",
              "--content-full-height":
                "calc(100vh - var(--header-height) - (var(--content-padding) * 2) - (var(--content-margin) * 2))"
            } as React.CSSProperties
          }>
          <PapSidebar variant="inset" />
          <SidebarInset>
            <PapHeader />
            <div className="bg-muted/40 flex flex-1 flex-col">
              <div className="@container/main p-(--content-padding) xl:group-data-[theme-content-layout=centered]/layout:container xl:group-data-[theme-content-layout=centered]/layout:mx-auto">
                {children}
              </div>
            </div>
          </SidebarInset>
        </SidebarProvider>
      </AuthGuard>
    </AuthProvider>
  );
}
