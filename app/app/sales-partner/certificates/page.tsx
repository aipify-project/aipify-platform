import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import {
  isMerchantSellerAccess,
  MERCHANT_SELLER_HOME_PATH,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";

export default async function SalesPartnerCertificatesPage() {
  const access = await resolveCommercialPanelAccess({
    prefer: "auto",
    includeMembershipSummary: false,
  });
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/certificates");
  }
  if (isMerchantSellerAccess(access)) {
    redirect(MERCHANT_SELLER_HOME_PATH);
  }

  const PartnersCertifications = (await import("@/app/partners/academy/certifications/page")).default;
  return <PartnersCertifications />;
}
