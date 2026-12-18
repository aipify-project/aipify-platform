import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { CspPortalSessionProvider } from "@/components/partners-portal/CspPortalSessionProvider";
import { AipifySystemNotice } from "@/components/ui/aipify-system-notice";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { SalesPartnerCommercialShell } from "@/components/app/sales-partner-commercial/SalesPartnerCommercialShell";
import { CspSalesPartnerAppShell } from "@/lib/sales-partner-app-migration/csp-app-shell";
import { getSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { getLocale } from "@/lib/i18n/get-locale";

/**
 * Sales Partner panel gate: CSP/growth partner OR operational tenant_commercial license.
 * Aipify certified sellers (CSP) never require a purchased Sales Partner business subscription.
 * Transient entitlement failures must not present as "license required".
 * Paid tenant_commercial owners get commercial shell; CSP/growth get seller nav shell with APP-mapped hrefs.
 */
export default async function SalesPartnerAppLayout({ children }: { children: ReactNode }) {
  // auto: CSP/growth seller shell wins when present; paid tenant_commercial otherwise.
  // Explicit commercial prefer remains on owner-module loaders (sellers invite, etc.).
  const access = await resolveCommercialPanelAccess({
    prefer: "auto",
    includeMembershipSummary: false,
  });

  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner");
  }

  if (access.kind === "unavailable" || access.kind === "denied") {
    const locale = await getLocale();
    const labels = await getSalesPartnerCommercialLabels(locale);

    if (access.kind === "unavailable") {
      return (
        <div className={`${AppLayoutClasses.pageWidth} px-4 sm:px-6 lg:px-8 py-10`}>
          <div className="mx-auto max-w-xl space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-6">
            <h1 className="text-xl font-semibold text-[color:var(--aipify-text-primary)]">
              {labels.entitlementTemporarilyUnavailableTitle}
            </h1>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.entitlementTemporarilyUnavailableBody}
            </p>
            <p className="text-xs text-[color:var(--aipify-text-muted)]">
              {labels.entitlementTemporarilyUnavailableHint}
            </p>
            <a
              href="/app/sales-partner"
              className="inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
            >
              {labels.entitlementTemporarilyUnavailableRetry}
            </a>
          </div>
        </div>
      );
    }

    if (access.entitlementState === "EXPIRED") {
      return <AipifySystemNotice status="subscription_required" />;
    }
    if (access.entitlementState === "ACTIVATION_PENDING") {
      return (
        <div className={`${AppLayoutClasses.pageWidth} px-4 sm:px-6 lg:px-8 py-10`}>
          <div className="mx-auto max-w-xl space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-6">
            <h1 className="text-xl font-semibold">{labels.entitlementActivationPendingTitle}</h1>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.entitlementActivationPendingBody}
            </p>
          </div>
        </div>
      );
    }
    const commercialDenied = access.entitlementState === "UNLICENSED";
    return (
      <AipifySystemNotice
        status={commercialDenied ? "commercial_license_required" : "csp_partner_required"}
      />
    );
  }

  if (access.source === "tenant_commercial") {
    return (
      <div
        className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap} px-4 sm:px-6 lg:px-8`}
      >
        <SalesPartnerCommercialShell>{children}</SalesPartnerCommercialShell>
      </div>
    );
  }

  // CSP / Growth: partner_identity access — full seller nav in APP (no paid SKU).
  return (
    <CspPortalSessionProvider>
      <CspSalesPartnerAppShell source={access.source}>{children}</CspSalesPartnerAppShell>
    </CspPortalSessionProvider>
  );
}
