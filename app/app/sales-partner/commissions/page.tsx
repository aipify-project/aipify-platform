import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";

export default async function SalesPartnerCommissionsPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/commissions");
  }
  if (access.source === "tenant_commercial") {
    redirect("/app/sales-partner/sales?tab=commissions");
  }

  const PartnersSettlement = (await import("@/app/partners/settlement/page")).default;
  return <PartnersSettlement />;
}
