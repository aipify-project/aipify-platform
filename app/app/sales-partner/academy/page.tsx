import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";

export default async function SalesPartnerAcademyPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/academy");
  }
  if (access.source === "tenant_commercial") {
    redirect("/app/sales-partner/marketing?tab=learning");
  }
  const PartnersAcademy = (await import("@/app/partners/academy/page")).default;
  return <PartnersAcademy />;
}
