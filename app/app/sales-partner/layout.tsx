import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { CspPortalSessionProvider } from "@/components/partners-portal/CspPortalSessionProvider";
import { AipifySystemNotice } from "@/components/ui/aipify-system-notice";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";

/**
 * Sales Partner panel gate: CSP/growth partner OR operational tenant_commercial license.
 * Feature owner: CUSTOMER APP (module host) + commercial Core APIs.
 */
export default async function SalesPartnerAppLayout({ children }: { children: ReactNode }) {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner");
  }
  if (access.kind === "denied") {
    return <AipifySystemNotice status="csp_partner_required" />;
  }

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
      <CspPortalSessionProvider>{children}</CspPortalSessionProvider>
    </div>
  );
}
