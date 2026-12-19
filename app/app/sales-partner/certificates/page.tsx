import { redirect } from "next/navigation";
import { SalesPartnerSellerCertificatesClient } from "@/components/app/sales-partner/SalesPartnerSellerCertificatesClient";
import { buildCspCertificationsLabels } from "@/lib/partners-portal/csp-workspace-labels";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function SalesPartnerCertificatesPage() {
  const access = await resolveCommercialPanelAccess({
    prefer: "auto",
    includeMembershipSummary: false,
  });
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/certificates");
  }
  if (access.kind === "allowed" && access.source === "tenant_seller") {
    const locale = await getLocale();
    const dict = await getDictionary(locale, ["partnersPortal"]);
    const t = createTranslator(dict);
    return (
      <div className="mx-auto w-full max-w-[1560px] px-4 py-6 sm:px-6 lg:px-8">
        <SalesPartnerSellerCertificatesClient
          labels={buildCspCertificationsLabels(t)}
          locale={locale}
        />
      </div>
    );
  }

  const PartnersCertifications = (await import("@/app/partners/academy/certifications/page")).default;
  return <PartnersCertifications />;
}
