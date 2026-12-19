import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import {
  isMerchantSellerAccess,
  MERCHANT_SELLER_HOME_PATH,
  shouldUseTenantCommercialOwnerSurface,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";

/** Personal attribution links — CSP thin-host; commercial uses marketing hub. */
export default async function SalesPartnerLinksPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/links");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    return null;
  }

  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect("/app/sales-partner/marketing?tab=links");
  }
  if (isMerchantSellerAccess(access)) {
    redirect(MERCHANT_SELLER_HOME_PATH);
  }

  const PartnersLinks = (await import("@/app/partners/referrals/links/page")).default;
  return <PartnersLinks />;
}
