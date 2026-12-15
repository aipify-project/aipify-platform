import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { isTenantCommercialAccess } from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";

/** Customers / prospects — CSP thin-host; commercial owners use sellers admin. */
export default async function SalesPartnerCustomersPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/customers");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    return null;
  }

  if (isTenantCommercialAccess(access)) {
    redirect("/app/sales-partner/sellers?tab=applications");
  }

  const PartnersProspects = (await import("@/app/partners/customers/prospects/page")).default;
  return <PartnersProspects />;
}
