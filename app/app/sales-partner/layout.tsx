import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { CspPortalSessionProvider } from "@/components/partners-portal/CspPortalSessionProvider";
import { AipifySystemNotice } from "@/components/ui/aipify-system-notice";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";

/**
 * Sales Partner panel gate: CSP/growth partner OR operational tenant_commercial license.
 * Feature owner: CUSTOMER APP (module host) + commercial Core APIs.
 *
 * Paid tenant_commercial owners must not mount the CSP portal session provider —
 * that fetch can stall the free-partner plane and was trapping paid owners on
 * "Aipify is preparing your content".
 */
export default async function SalesPartnerAppLayout({ children }: { children: ReactNode }) {
  const access = await resolveCommercialPanelAccess({ prefer: "sales_partner_commercial" });
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner");
  }
  if (access.kind === "denied") {
    // Commercial unpaid/suspended is not the same as missing CSP partner identity.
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

  const shell = (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
      {children}
    </div>
  );

  if (access.source === "tenant_commercial") {
    return shell;
  }

  return <CspPortalSessionProvider>{shell}</CspPortalSessionProvider>;
}
