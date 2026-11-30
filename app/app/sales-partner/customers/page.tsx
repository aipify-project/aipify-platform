import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";

export default async function SalesPartnerCustomersPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/customers");
  }
  if (access.source === "tenant_commercial") {
    redirect("/app/sales-partner/sellers?tab=applications");
  }
  const PartnersProspects = (await import("@/app/partners/customers/prospects/page")).default;
  return <PartnersProspects />;
}
