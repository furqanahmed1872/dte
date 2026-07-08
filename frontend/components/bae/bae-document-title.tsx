"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { formatBaeDocumentTitle, resolveBaePageTitle } from "@/lib/bae/navigation";

export function BaeDocumentTitle() {
  const pathname = usePathname();

  useEffect(() => {
    document.title = formatBaeDocumentTitle(resolveBaePageTitle(pathname));
  }, [pathname]);

  return null;
}
