import { redirect } from "next/navigation";
import { SalesPartnerCommercialSurfacePanel } from "@/components/app/sales-partner-commercial";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";

export default async function SalesPartnerAcademyPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner/academy");
  }
  if (ctx.mode === "csp") {
    const PartnersAcademy = (await import("@/app/partners/academy/training/page")).default;
    return <PartnersAcademy />;
  }

  return (
    <SalesPartnerCommercialSurfacePanel
      labels={ctx.labels}
      surfaceId="academy"
      licenseActive={ctx.licenseActive}
      emptyActionHref="/app/sales-partner"
    />
  );
}
