"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { formatPapDocumentTitle, resolvePapPageTitle } from "@/lib/pap/navigation";

export function PapDocumentTitle() {
  const pathname = usePathname();

  useEffect(() => {
    document.title = formatPapDocumentTitle(resolvePapPageTitle(pathname));
  }, [pathname]);

  return null;
}
