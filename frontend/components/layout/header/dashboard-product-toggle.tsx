"use client";

import { usePathname, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PRODUCTS = [
  { id: "pap", label: "PAP", href: "/dashboard/pap" },
  { id: "bae", label: "BAE", href: "/dashboard/bae" }
] as const;

export function DashboardProductToggle() {
  const pathname = usePathname();
  const router = useRouter();

  const activeProduct = pathname.startsWith("/dashboard/bae") ? "bae" : "pap";

  return (
    <div className="bg-muted inline-flex items-center rounded-lg p-0.5">
      {PRODUCTS.map((product) => (
        <Button
          key={product.id}
          type="button"
          size="sm"
          variant="ghost"
          className={cn(
            "h-8 px-3 text-xs font-semibold",
            activeProduct === product.id && "bg-background text-foreground shadow-sm"
          )}
          onClick={() => {
            if (activeProduct !== product.id) {
              router.push(product.href);
            }
          }}>
          {product.label}
        </Button>
      ))}
    </div>
  );
}
