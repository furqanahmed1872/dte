import React from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { BaeSidebar } from "@/components/layout/sidebar/bae-sidebar";
import { BaeHeader } from "@/components/layout/header/bae-header";
import { AuthProvider } from "@/providers/AuthProvider";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { BaeDocumentTitle } from "@/components/bae/bae-document-title";
import { BAE_APP_NAME } from "@/lib/bae/navigation";
import { BaeLlmStatusProvider } from "@/providers/BaeLlmStatusProvider";

export const metadata: Metadata = {
  title: {
    default: BAE_APP_NAME,
    template: `%s | ${BAE_APP_NAME}`
  }
};

export default async function BaeLayout({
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
        <BaeDocumentTitle />
        <SidebarProvider
          defaultOpen={defaultOpen}
          style={
            {
              "--sidebar-width": "14rem",
              "--sidebar-width-icon": "3rem",
              "--header-height": "calc(var(--spacing) * 14)",
              "--content-padding": "calc(var(--spacing) * 4)",
              "--content-margin": "calc(var(--spacing) * 1.5)",
              "--content-full-height":
                "calc(100vh - var(--header-height) - (var(--content-padding) * 2) - (var(--content-margin) * 2))"
            } as React.CSSProperties
          }>
          <BaeSidebar variant="inset" />
          <SidebarInset>
            <BaeHeader />
            <BaeLlmStatusProvider>
            <div className="bg-muted/40 flex flex-1 flex-col">
              <div className="@container/main p-(--content-padding) xl:group-data-[theme-content-layout=centered]/layout:container xl:group-data-[theme-content-layout=centered]/layout:mx-auto">
                {children}
              </div>
            </div>
            </BaeLlmStatusProvider>
          </SidebarInset>
        </SidebarProvider>
      </AuthGuard>
    </AuthProvider>
  );
}
