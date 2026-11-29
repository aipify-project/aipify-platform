import { redirect } from "next/navigation";
import { SalesPartnerCommercialMessagesPanel } from "@/components/app/sales-partner-commercial";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";

/** Tenant seller messages — Agent 3 TCM Core ownership; thin APP host. */
export default async function SalesPartnerMessagesPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner/messages");
  }
  if (ctx.mode === "csp") {
    const PartnersMessages = (await import("@/app/partners/account/messages/page")).default;
    return <PartnersMessages />;
  }

  return (
    <SalesPartnerCommercialMessagesPanel
      labels={ctx.labels}
      programId={ctx.programId}
      licenseActive={ctx.licenseActive}
    />
  );
}
