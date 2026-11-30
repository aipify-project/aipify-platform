import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { isTenantCommercialAccess } from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";

export default async function SalesPartnerEmailTemplatesPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/settings?tab=communication");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    return null;
  }

  if (isTenantCommercialAccess(access)) {
    redirect("/app/sales-partner/settings?tab=communication");
  }
  redirect("/partners/marketing/email-templates");
}
