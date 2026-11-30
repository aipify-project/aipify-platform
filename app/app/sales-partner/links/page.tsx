import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";

export default async function SalesPartnerLinksPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/links");
  }
  if (access.source === "tenant_commercial") {
    redirect("/app/sales-partner/marketing?tab=links");
  }
  redirect("/partners/tools/links");
}
