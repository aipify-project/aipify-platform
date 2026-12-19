import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import {
  isMerchantSellerAccess,
  MERCHANT_SELLER_HOME_PATH,
  shouldUseTenantCommercialOwnerSurface,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";

/** Marketing email templates — CSP thin-host; commercial uses settings communication. */
export default async function SalesPartnerEmailTemplatesPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/email-templates");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    return null;
  }

  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect("/app/sales-partner/settings?tab=communication");
  }
  if (isMerchantSellerAccess(access)) {
    redirect(MERCHANT_SELLER_HOME_PATH);
  }

  const PartnersEmailTemplates = (
    await import("@/app/partners/marketing/email-templates/page")
  ).default;
  return <PartnersEmailTemplates />;
}
