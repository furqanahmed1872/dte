import { BaeWorkflowStepper } from "./bae-workflow-stepper";
import { BaePageHeader } from "./bae-page-header";
import { getBaeNavItem } from "@/lib/bae/navigation";

export function BaePageShell({
  navHref,
  title,
  description,
  children,
  showStepper = true
}: {
  /** When set, title and description come from navigation.ts */
  navHref?: string;
  title?: string;
  description?: string;
  children: React.ReactNode;
  showStepper?: boolean;
}) {
  const navItem = navHref ? getBaeNavItem(navHref) : undefined;
  const pageTitle = title ?? navItem?.title ?? "BAE";
  const pageDescription = description ?? navItem?.description ?? "";

  return (
    <div className="space-y-4">
      <div>
        {showStepper ? <BaeWorkflowStepper /> : null}
        <BaePageHeader title={pageTitle} description={pageDescription} />
      </div>
      {children}
    </div>
  );
}
