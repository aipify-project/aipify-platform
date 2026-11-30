import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";

export default async function SalesPartnerEmailTemplatesPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/settings?tab=communication");
  }
  if (access.source === "tenant_commercial") {
    redirect("/app/sales-partner/settings?tab=communication");
  }
  const PartnersEmail = (await import("@/app/partners/marketing/email-templates/page")).default;
  return <PartnersEmail />;
}
