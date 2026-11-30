import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { isTenantCommercialAccess } from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";

export default async function SalesPartnerMaterialsPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/materials");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    return null;
  }

  if (isTenantCommercialAccess(access)) {
    redirect("/app/sales-partner/marketing?tab=materials");
  }
  redirect("/partners/marketing/assets");
}
