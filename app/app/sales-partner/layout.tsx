import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { CspPortalSessionProvider } from "@/components/partners-portal/CspPortalSessionProvider";
import { AipifySystemNotice } from "@/components/ui/aipify-system-notice";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { SalesPartnerCommercialShell } from "@/components/app/sales-partner-commercial/SalesPartnerCommercialShell";

/**
 * Sales Partner panel gate: CSP/growth partner OR operational tenant_commercial license.
 * Paid tenant_commercial owners get six-tab shell — never CSP session provider.
 */
export default async function SalesPartnerAppLayout({ children }: { children: ReactNode }) {
  const access = await resolveCommercialPanelAccess({ prefer: "sales_partner_commercial" });
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner");
  }
  if (access.kind === "denied") {
    const commercialDenied =
      access.reason.includes("commercial") ||
      access.reason.includes("license") ||
      access.reason === "csp_partner_or_commercial_license_required";
    return (
      <AipifySystemNotice
        status={commercialDenied ? "commercial_license_required" : "csp_partner_required"}
      />
    );
  }

  if (access.source === "tenant_commercial") {
    return (
      <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
        <SalesPartnerCommercialShell>{children}</SalesPartnerCommercialShell>
      </div>
    );
  }

  return (
    <CspPortalSessionProvider>
      <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
        {children}
      </div>
    </CspPortalSessionProvider>
  );
}
