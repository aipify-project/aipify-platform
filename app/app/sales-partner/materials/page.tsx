import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";

export default async function SalesPartnerMaterialsPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/materials");
  }
  if (access.source === "tenant_commercial") {
    redirect("/app/sales-partner/marketing?tab=materials");
  }
  const PartnersMaterials = (await import("@/app/partners/materials/page")).default;
  return <PartnersMaterials />;
}
