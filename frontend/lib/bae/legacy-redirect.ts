import { redirect } from "next/navigation";

import { BAE_LEGACY_REDIRECTS } from "@/lib/bae/navigation";

export function baeLegacyRedirect(pathname: string): never {
  const target = BAE_LEGACY_REDIRECTS[pathname];
  if (!target) {
    redirect("/dashboard/bae");
  }
  redirect(target);
}
